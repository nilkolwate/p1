# CircularGallery + ZombieGallery Integration

This implementation provides an interactive, WebGL-powered gallery to visualize and manage detected zombie resources in your Azure infrastructure.

## 📁 Files Created

### 1. **CircularGallery.jsx**
Core interactive gallery component using WebGL (ogl library) for high-performance rendering.

#### Props:
```jsx
<CircularGallery
  items={[{ image: 'url', text: 'label' }]}  // Gallery items
  bend={1}                  // Curve intensity (0 = no curve, higher = more curve)
  textColor="#ffffff"       // Text label color
  borderRadius={0.05}       // Rounded corners (0-1)
  font="bold 30px Figtree"  // Text font
  scrollSpeed={2}           // Scroll sensitivity
  scrollEase={0.05}         // Easing factor for smooth scrolling
/>
```

#### Interactions:
- **Mouse Wheel**: Scroll through items
- **Click & Drag**: Manual carousel navigation
- **Touch**: Mobile support included

### 2. **ZombieGallery.jsx**
Wrapper component that fetches zombie resources from `/api/scan` and displays them in CircularGallery.

#### Features:
- Automatically fetches zombie resources from backend
- Generates colored placeholder images by resource type
- Displays real-time cost savings summary
- Error handling with retry functionality
- Demo/fallback items if fetch fails
- Loading state with spinner

#### Resource Types Displayed:
- 🧟 **Zombie VMs** - Deallocated or unused virtual machines
- 💾 **Orphaned Disks** - Unattached storage disks
- 🔗 **Unused Public IPs** - Public IP addresses not in use

### 3. **CSS Files**
- **CircularGallery.css** - Gallery container styles
- **ZombieGallery.css** - Wrapper styling with gradient backgrounds, animations, and responsive layout

## 🚀 Usage

### Option A: React Integration (Recommended)

```jsx
import React from 'react';
import ZombieGallery from './ZombieGallery';

function App() {
  return (
    <div>
      <ZombieGallery />
    </div>
  );
}

export default App;
```

### Option B: Use CircularGallery Directly with Custom Data

```jsx
import React, { useState, useEffect } from 'react';
import CircularGallery from './CircularGallery';

function MyComponent() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    // Your custom data fetching
    const customItems = [
      { image: 'image-url-1', text: 'Resource 1' },
      { image: 'image-url-2', text: 'Resource 2' },
      // ...
    ];
    setItems(customItems);
  }, []);

  return (
    <div style={{ height: '600px', position: 'relative' }}>
      <CircularGallery 
        items={items} 
        bend={3} 
        textColor="#ffffff" 
        borderRadius={0.05}
        scrollEase={0.02}
      />
    </div>
  );
}
```

## 📊 Data Format

The `items` prop expects an array of objects:

```javascript
[
  {
    image: "data:image/png;base64,..." // or "https://..."
    text: "Resource Name",
    resource: { // optional - for custom handling
      id: "resource-id",
      type: "zombie_vm",
      monthly_cost_usd: 50.00,
      // ... other resource data
    }
  }
]
```

## 🔗 API Integration

### Fetching Zombie Resources
```javascript
fetch('/api/scan')
  .then(res => res.json())
  .then(data => {
    console.log(data.resources);     // Array of zombie resources
    console.log(data.summary);       // Cost savings summary
  });
```

### Response Structure
```json
{
  "resources": [
    {
      "id": "resource-id",
      "name": "vm-prod-old",
      "type": "zombie_vm",
      "region": "eastus",
      "monthly_cost_usd": 50.00,
      "annual_cost_usd": 600.00
    }
  ],
  "summary": {
    "total_zombie_resources": 5,
    "zombie_vms": 2,
    "orphaned_disks": 2,
    "unused_pips": 1,
    "potential_monthly_savings_usd": 250.00,
    "potential_annual_savings_usd": 3000.00
  },
  "cached": false
}
```

## 🎨 Customization

### Generate Custom Images
```javascript
const generateResourceImage = (text, bgColor, accentColor) => {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  
  // Your custom rendering logic
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 800, 600);
  // ... add more graphics
  
  return canvas.toDataURL();
};
```

### Modify Gallery Appearance
All styles can be overridden via CSS:
```css
.circular-gallery {
  /* Your custom styles */
}
```

## 🎯 Performance Tips

1. **Image Optimization**: Pre-generate and cache resource images
2. **Data Caching**: Backend caches scan results for 60 seconds (configurable)
3. **Lazy Loading**: Load items incrementally for large datasets
4. **Mobile**: Automatically adapts to smaller screens

## 🔧 Dependencies

The components use:
- `ogl` - WebGL rendering library (peer dependency)
- `React` - Component framework
- CSS3 - Grid, flexbox, animations

Install ogl:
```bash
npm install ogl
```

## 📱 Browser Support

- Chrome/Edge: ✅ Full support
- Firefox: ✅ Full support
- Safari: ✅ Full support (iOS 14+)
- Mobile browsers: ✅ Touch support included

## 🐛 Troubleshooting

### Gallery Not Rendering
- Ensure container has defined height
- Check WebGL support in browser (chrome://gpu)
- Verify images load correctly (check Network tab)

### Scroll Not Working
- Check mouse wheel event listeners are attached
- On touchscreen devices, use touch swipe

### Images Not Loading
- Verify image URLs are accessible
- Check CORS headers for remote images
- Use `crossOrigin="anonymous"` attribute

## 📚 Example: Full Integration

```jsx
import React from 'react';
import ZombieGallery from './ZombieGallery';
import './App.css';

function App() {
  return (
    <div className="app">
      <header>
        <h1>Green Cloud - Cost Intelligence</h1>
      </header>
      
      <main>
        <section>
          <ZombieGallery />
        </section>
      </main>
      
      <footer>
        <p>Monitor and terminate unused cloud resources</p>
      </footer>
    </div>
  );
}

export default App;
```

## 🎬 Demo Mode

For testing without a backend:
```jsx
<CircularGallery
  items={[
    { image: generateDemoImage('VM-Test-01'), text: 'VM-Test-01' },
    { image: generateDemoImage('Disk-Old'), text: 'Disk-Old' },
    // ... more items
  ]}
  bend={2}
  scrollSpeed={2}
/>
```

## 📄 License

These components are designed for the Green Cloud cost monitoring platform.
