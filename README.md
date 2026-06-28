# 🟢 Green Cloud Cost Monitor

**Azure Zombie Resource Detector & Carbon Footprint Estimator**  
Formula 1 telemetry-style dashboard — no CSS frameworks, pure raw CSS.

---

## Architecture

```
green-cloud-monitor/
├── cloud-logic/          # Python — Azure SDK scanner
│   ├── zombie_scanner.py # Auth via Service Principal, finds zombie VMs + disks
│   └── requirements.txt  # azure-mgmt-compute, azure-mgmt-monitor, azure-identity
├── backend/              # Node.js — API orchestrator
│   ├── server.js         # Express server, spawns Python, serves REST + frontend
│   └── package.json
├── frontend/             # Pure HTML/CSS/JS dashboard
│   └── index.html        # F1 telemetry dark-mode UI
├── .env.example          # Credential template
└── README.md
```

## Quick Start

### 1. Clone & configure
```bash
cp .env.example .env
# Edit .env — set MOCK_MODE=true for demo (no Azure needed)
```

### 2. Python dependencies
```bash
cd cloud-logic
pip install -r requirements.txt
# Test the scanner directly:
python zombie_scanner.py
```

### 3. Node.js API server
```bash
cd backend
npm install
npm start
# → http://localhost:3001
```

### 4. Open dashboard
Visit **http://localhost:3001** in your browser.

---

## Azure Live Mode

Set in `.env`:
```env
MOCK_MODE=false
AZURE_TENANT_ID=your-tenant-id
AZURE_CLIENT_ID=your-client-id
AZURE_CLIENT_SECRET=your-client-secret
AZURE_SUBSCRIPTION_ID=your-subscription-id
```

**Required Azure permissions for the Service Principal:**
- `Reader` on the subscription (list VMs, disks)
- `Monitoring Reader` (fetch CPU metrics from Azure Monitor)
- `Virtual Machine Contributor` (optional — for actual shutdown)

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/scan` | Run zombie scanner, returns JSON report |
| `GET` | `/api/scan?refresh=true` | Force re-scan (bypass 60s cache) |
| `POST` | `/api/shutdown` | Deallocate VM or delete orphaned disk |
| `GET` | `/api/health` | Server health + mode info |

### Shutdown request body:
```json
{
  "resourceId": "/subscriptions/.../virtualMachines/my-vm",
  "resourceName": "my-vm",
  "resourceType": "zombie_vm"
}
```

---

## Zombie Detection Logic

**Zombie VMs** — Virtual machines that are:
- Currently in `PowerState/running`
- Average CPU < **5%** over the past **7 days**

**Orphaned Disks** — Managed disks where:
- `managedBy` property is `null` (not attached to any VM)

**Carbon estimation:**
- Global Azure average: **0.233 kg CO₂ / kWh**
- Savings displayed in monthly and annual projections

---

## Dashboard Features

- ⚡ **KPI sidebar** — live-animated savings, CO₂, and energy waste figures
- 🗂 **Resource grid** — filterable by type (All / Zombie VMs / Orphaned Disks)
- 🔴 **Shut Down button** — triggers API with confirmation modal
- 🌿 **Carbon bar** — visual intensity gauge
- 📡 **Browser fallback** — works in standalone mode without the Node.js API
