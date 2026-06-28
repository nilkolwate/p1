"""
Green Cloud Monitor — Azure Zombie Resource Detector
Authenticates via Service Principal, finds VMs with <5% CPU over 7 days,
estimates carbon footprint and cost waste.
"""
import os
import json
import sys
from datetime import datetime, timedelta, timezone
from dotenv import load_dotenv

load_dotenv()

# ── Mock mode (runs without real Azure creds) ──────────────────────────────
MOCK_MODE = os.getenv("MOCK_MODE", "true").lower() == "true"

CARBON_INTENSITY_KG_PER_KWH = 0.233   # Azure global avg (kg CO₂ / kWh)
COST_PER_HOUR_DEFAULT = 0.096          # USD — Standard_B2s baseline

MOCK_RESOURCES = [
    {
        "id": "/subscriptions/xxxx/resourceGroups/prod-rg/providers/Microsoft.Compute/virtualMachines/api-server-01",
        "name": "api-server-01",
        "resource_group": "prod-rg",
        "location": "eastus",
        "vm_size": "Standard_D4s_v3",
        "status": "running",
        "avg_cpu_percent": 1.2,
        "monthly_cost_usd": 140.16,
        "monthly_kwh": 180.0,
        "monthly_co2_kg": 41.94,
        "type": "zombie_vm",
        "tags": {"env": "staging", "owner": "team-backend"},
        "last_activity": "2025-06-01T10:22:00Z",
    },
    {
        "id": "/subscriptions/xxxx/resourceGroups/dev-rg/providers/Microsoft.Compute/virtualMachines/build-agent-03",
        "name": "build-agent-03",
        "resource_group": "dev-rg",
        "location": "westeurope",
        "vm_size": "Standard_B4ms",
        "status": "running",
        "avg_cpu_percent": 0.4,
        "monthly_cost_usd": 124.42,
        "monthly_kwh": 152.0,
        "monthly_co2_kg": 35.42,
        "type": "zombie_vm",
        "tags": {"env": "dev", "owner": "team-devops"},
        "last_activity": "2025-05-28T08:10:00Z",
    },
    {
        "id": "/subscriptions/xxxx/resourceGroups/legacy-rg/providers/Microsoft.Compute/virtualMachines/db-replica-old",
        "name": "db-replica-old",
        "resource_group": "legacy-rg",
        "location": "eastus2",
        "vm_size": "Standard_E8s_v3",
        "status": "running",
        "avg_cpu_percent": 2.9,
        "monthly_cost_usd": 392.10,
        "monthly_kwh": 480.0,
        "monthly_co2_kg": 111.84,
        "type": "zombie_vm",
        "tags": {"env": "production", "owner": "team-data"},
        "last_activity": "2025-04-15T22:30:00Z",
    },
    {
        "id": "/subscriptions/xxxx/resourceGroups/prod-rg/providers/Microsoft.Compute/disks/orphaned-data-disk-01",
        "name": "orphaned-data-disk-01",
        "resource_group": "prod-rg",
        "location": "eastus",
        "vm_size": "1024 GB Premium SSD",
        "status": "unattached",
        "avg_cpu_percent": None,
        "monthly_cost_usd": 131.07,
        "monthly_kwh": 28.0,
        "monthly_co2_kg": 6.52,
        "type": "orphaned_disk",
        "tags": {},
        "last_activity": "2025-03-22T14:00:00Z",
    },
    {
        "id": "/subscriptions/xxxx/resourceGroups/test-rg/providers/Microsoft.Compute/disks/snapshot-backup-legacy",
        "name": "snapshot-backup-legacy",
        "resource_group": "test-rg",
        "location": "westus",
        "vm_size": "512 GB Standard SSD",
        "status": "unattached",
        "avg_cpu_percent": None,
        "monthly_cost_usd": 20.48,
        "monthly_kwh": 8.0,
        "monthly_co2_kg": 1.86,
        "type": "orphaned_disk",
        "tags": {"created-by": "auto-backup"},
        "last_activity": "2025-01-10T06:00:00Z",
    },
]


def get_mock_results():
    total_savings = sum(r["monthly_cost_usd"] for r in MOCK_RESOURCES)
    total_co2 = sum(r["monthly_co2_kg"] for r in MOCK_RESOURCES)
    total_kwh = sum(r["monthly_kwh"] for r in MOCK_RESOURCES)
    return {
        "scan_timestamp": datetime.now(timezone.utc).isoformat(),
        "mode": "mock",
        "subscription_id": "xxxx-demo-subscription",
        "summary": {
            "total_zombie_resources": len(MOCK_RESOURCES),
            "zombie_vms": sum(1 for r in MOCK_RESOURCES if r["type"] == "zombie_vm"),
            "orphaned_disks": sum(1 for r in MOCK_RESOURCES if r["type"] == "orphaned_disk"),
            "potential_monthly_savings_usd": round(total_savings, 2),
            "potential_annual_savings_usd": round(total_savings * 12, 2),
            "monthly_co2_kg": round(total_co2, 2),
            "monthly_kwh_wasted": round(total_kwh, 2),
            "trees_equivalent": round(total_co2 / 21.77, 1),  # avg tree absorbs 21.77kg/yr
        },
        "resources": MOCK_RESOURCES,
    }


def get_live_results():
    """Real Azure SDK path — requires valid Service Principal credentials."""
    from azure.identity import ClientSecretCredential
    from azure.mgmt.compute import ComputeManagementClient
    from azure.mgmt.monitor import MonitorManagementClient

    tenant_id = os.environ["AZURE_TENANT_ID"]
    client_id = os.environ["AZURE_CLIENT_ID"]
    client_secret = os.environ["AZURE_CLIENT_SECRET"]
    subscription_id = os.environ["AZURE_SUBSCRIPTION_ID"]

    credential = ClientSecretCredential(tenant_id, client_id, client_secret)
    compute_client = ComputeManagementClient(credential, subscription_id)
    monitor_client = MonitorManagementClient(credential, subscription_id)

    end_time = datetime.now(timezone.utc)
    start_time = end_time - timedelta(days=7)
    time_grain = "PT1H"

    zombie_resources = []

    for vm in compute_client.virtual_machines.list_all():
        rg = vm.id.split("/")[4]
        instance_view = compute_client.virtual_machines.instance_view(rg, vm.name)
        statuses = [s.code for s in instance_view.statuses]
        if "PowerState/running" not in statuses:
            continue

        metrics = monitor_client.metrics.list(
            vm.id,
            timespan=f"{start_time.isoformat()}/{end_time.isoformat()}",
            interval=time_grain,
            metricnames="Percentage CPU",
            aggregation="Average",
        )

        cpu_values = []
        for metric in metrics.value:
            for ts in metric.timeseries:
                for dp in ts.data:
                    if dp.average is not None:
                        cpu_values.append(dp.average)

        avg_cpu = sum(cpu_values) / len(cpu_values) if cpu_values else 0.0

        if avg_cpu < 5.0:
            size = vm.hardware_profile.vm_size if vm.hardware_profile else "Unknown"
            monthly_cost = COST_PER_HOUR_DEFAULT * 730
            monthly_kwh = 180.0
            zombie_resources.append({
                "id": vm.id,
                "name": vm.name,
                "resource_group": rg,
                "location": vm.location,
                "vm_size": size,
                "status": "running",
                "avg_cpu_percent": round(avg_cpu, 2),
                "monthly_cost_usd": round(monthly_cost, 2),
                "monthly_kwh": monthly_kwh,
                "monthly_co2_kg": round(monthly_kwh * CARBON_INTENSITY_KG_PER_KWH, 2),
                "type": "zombie_vm",
                "tags": dict(vm.tags) if vm.tags else {},
                "last_activity": end_time.isoformat(),
            })

    # Orphaned disks
    for disk in compute_client.disks.list():
        if disk.managed_by is None:
            rg = disk.id.split("/")[4]
            size_gb = disk.disk_size_gb or 0
            monthly_cost = size_gb * 0.128
            monthly_kwh = size_gb * 0.03
            zombie_resources.append({
                "id": disk.id,
                "name": disk.name,
                "resource_group": rg,
                "location": disk.location,
                "vm_size": f"{size_gb} GB {disk.sku.name if disk.sku else ''}",
                "status": "unattached",
                "avg_cpu_percent": None,
                "monthly_cost_usd": round(monthly_cost, 2),
                "monthly_kwh": round(monthly_kwh, 2),
                "monthly_co2_kg": round(monthly_kwh * CARBON_INTENSITY_KG_PER_KWH, 2),
                "type": "orphaned_disk",
                "tags": dict(disk.tags) if disk.tags else {},
                "last_activity": disk.time_created.isoformat() if disk.time_created else None,
            })

    total_savings = sum(r["monthly_cost_usd"] for r in zombie_resources)
    total_co2 = sum(r["monthly_co2_kg"] for r in zombie_resources)
    total_kwh = sum(r["monthly_kwh"] for r in zombie_resources)

    return {
        "scan_timestamp": end_time.isoformat(),
        "mode": "live",
        "subscription_id": subscription_id,
        "summary": {
            "total_zombie_resources": len(zombie_resources),
            "zombie_vms": sum(1 for r in zombie_resources if r["type"] == "zombie_vm"),
            "orphaned_disks": sum(1 for r in zombie_resources if r["type"] == "orphaned_disk"),
            "potential_monthly_savings_usd": round(total_savings, 2),
            "potential_annual_savings_usd": round(total_savings * 12, 2),
            "monthly_co2_kg": round(total_co2, 2),
            "monthly_kwh_wasted": round(total_kwh, 2),
            "trees_equivalent": round(total_co2 / 21.77, 1),
        },
        "resources": zombie_resources,
    }


if __name__ == "__main__":
    try:
        result = get_mock_results() if MOCK_MODE else get_live_results()
        print(json.dumps(result, indent=2))
        sys.exit(0)
    except Exception as e:
        error = {"error": str(e), "type": type(e).__name__}
        print(json.dumps(error), file=sys.stderr)
        sys.exit(1)
