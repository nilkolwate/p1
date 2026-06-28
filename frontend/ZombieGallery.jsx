import React, { useState, useEffect } from 'react';
import CircularGallery from './CircularGallery';
import './ZombieGallery.css';

/**
 * ZombieGallery - Displays detected zombie resources in an interactive circular gallery
 * Fetches data from /api/scan and transforms it for CircularGallery display
 */
export default function ZombieGallery() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    fetchZombieResources();
  }, []);

  const fetchZombieResources = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/scan');
      const data = await response.json();

      if (data.error) {
        throw new Error(data.error);
      }

      // Transform resources into gallery items
      const galleryItems = (data.resources || []).map((resource) => ({
        image: generateResourceImage(resource.type),
        text: formatResourceName(resource.name),
        resource // Keep reference for detail view
      }));

      setItems(galleryItems);
      setSummary(data.summary);
      setError(null);
    } catch (err) {
      console.error('Error fetching zombie resources:', err);
      setError(err.message);
      // Set default demo items if fetch fails
      setItems(getDemoItems());
    } finally {
      setLoading(false);
    }
  };

  /**
   * Generate a colored placeholder image for each resource type
   */
  const generateResourceImage = (resourceType) => {
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 600;
    const ctx = canvas.getContext('2d');

    // Color scheme by resource type
    const colors = {
      zombie_vm: { bg: '#1a1a2e', accent: '#ef233c' },
      orphaned_disk: { bg: '#16213e', accent: '#ffd60a' },
      unused_pip: { bg: '#0f3460', accent: '#00d9ff' },
      default: { bg: '#1e1e1e', accent: '#8338ec' }
    };

    const color = colors[resourceType] || colors.default;

    // Background gradient
    const gradient = ctx.createLinearGradient(0, 0, 800, 600);
    gradient.addColorStop(0, color.bg);
    gradient.addColorStop(1, color.accent + '20');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 800, 600);

    // Resource type icon
    ctx.fillStyle = color.accent;
    ctx.font = 'bold 120px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const icons = {
      zombie_vm: '⚡',
      orphaned_disk: '💾',
      unused_pip: '🔗',
      default: '⚠️'
    };

    ctx.fillText(icons[resourceType] || icons.default, 400, 200);

    // Resource type label
    ctx.font = 'bold 32px monospace';
    ctx.fillText(resourceType.replace(/_/g, ' ').toUpperCase(), 400, 350);

    // Decay/zombie effect with particles
    ctx.fillStyle = color.accent + '40';
    for (let i = 0; i < 50; i++) {
      const x = Math.random() * 800;
      const y = Math.random() * 600;
      const size = Math.random() * 3;
      ctx.fillRect(x, y, size, size);
    }

    return canvas.toDataURL();
  };

  /**
   * Format resource name for display
   */
  const formatResourceName = (name) => {
    if (!name) return 'Unknown';
    // Truncate long names and add ellipsis
    return name.length > 20 ? name.substring(0, 17) + '...' : name;
  };

  /**
   * Demo items for fallback/preview
   */
  const getDemoItems = () => [
    {
      image: generateResourceImage('zombie_vm'),
      text: 'VM-prod-old-01'
    },
    {
      image: generateResourceImage('orphaned_disk'),
      text: 'disk-backup-2023'
    },
    {
      image: generateResourceImage('unused_pip'),
      text: 'app-gateway-unused'
    },
    {
      image: generateResourceImage('zombie_vm'),
      text: 'dev-test-instance'
    },
    {
      image: generateResourceImage('orphaned_disk'),
      text: 'storage-old-snapshot'
    }
  ];

  return (
    <div className="zombie-gallery-container">
      <div className="zombie-gallery-header">
        <h2>🧟 Zombie Resources</h2>
        <p className="subtitle">Unused resources that can be terminated to save costs</p>
      </div>

      {error && (
        <div className="error-banner">
          <span>⚠️ Error: {error}</span>
          <button onClick={fetchZombieResources} className="retry-btn">
            Retry
          </button>
        </div>
      )}

      {summary && (
        <div className="zombie-summary">
          <div className="summary-stat">
            <div className="stat-value">{summary.total_zombie_resources}</div>
            <div className="stat-label">Total Zombies</div>
          </div>
          <div className="summary-stat">
            <div className="stat-value">${summary.potential_monthly_savings_usd}</div>
            <div className="stat-label">Monthly Savings</div>
          </div>
          <div className="summary-stat">
            <div className="stat-value">${summary.potential_annual_savings_usd}</div>
            <div className="stat-label">Annual Savings</div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="loading-container">
          <div className="spinner"></div>
          <p>Scanning for zombie resources...</p>
        </div>
      ) : items.length > 0 ? (
        <div className="gallery-wrapper">
          <CircularGallery
            items={items}
            bend={1}
            textColor="#ffffff"
            borderRadius={0.05}
            font="bold 20px monospace"
            scrollSpeed={2}
            scrollEase={0.05}
          />
          <div className="gallery-info">
            <p>Scroll to browse resources • Click to terminate</p>
          </div>
        </div>
      ) : (
        <div className="empty-state">
          <p>✨ No zombie resources detected! Your Azure resources are clean.</p>
        </div>
      )}
    </div>
  );
}
