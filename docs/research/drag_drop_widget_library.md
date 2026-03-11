# Drag-and-Drop Widget Layout Library Research

**Date**: March 2026
**Project**: Launchpad (BLP) Free-Form Widget Dashboard
**Research Scope**: Comparison of drag-and-drop grid layout libraries for React 18+ with layout persistence

---

## RECOMMENDATION

**Use `react-grid-layout` v1.4.4+ because it provides:**
- ✅ Grid-based and free-form widget positioning with drag-and-drop
- ✅ Built-in resizing support with configurable handles
- ✅ React 18+ compatibility with no flushSync warnings
- ✅ JSON serializable layout format (perfect for SQLite persistence)
- ✅ Responsive breakpoints (desktop/mobile support)
- ✅ Large active community (13k+ GitHub stars, 2.5M+ npm downloads/month)
- ✅ Excellent documentation and 10+ years of production use
- ✅ Performance proven with 10-20 widgets

**Bundle Size**: ~25 KB gzipped (includes drag + resize)

---

## INSTALLATION

```bash
npm install react-grid-layout@1.4.4 --save
npm install --save-dev @types/react-grid-layout
```

Or with yarn:
```bash
yarn add react-grid-layout@1.4.4
yarn add -D @types/react-grid-layout
```

---

## USAGE EXAMPLE

### Basic Widget Dashboard with Persistence

```jsx
import React, { useState, useEffect } from 'react';
import { Responsive, WidthProvider } from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';

const ResponsiveGridLayout = WidthProvider(Responsive);

export function WidgetDashboard() {
  const [layout, setLayout] = useState([]);
  const [widgets, setWidgets] = useState({
    1: { title: 'Chart A', content: 'Sales data' },
    2: { title: 'Chart B', content: 'User metrics' },
    3: { title: 'Stats', content: 'Key numbers' },
  });

  // Load persisted layout from localStorage (or database)
  useEffect(() => {
    const savedLayout = localStorage.getItem('widget_layout');
    if (savedLayout) {
      try {
        setLayout(JSON.parse(savedLayout));
      } catch (e) {
        console.error('Failed to parse saved layout:', e);
        setLayout(getDefaultLayout());
      }
    } else {
      setLayout(getDefaultLayout());
    }
  }, []);

  // Default layout for fresh start
  const getDefaultLayout = () => [
    { i: '1', x: 0, y: 0, w: 4, h: 3, static: false },
    { i: '2', x: 4, y: 0, w: 4, h: 3, static: false },
    { i: '3', x: 0, y: 3, w: 4, h: 2, static: false },
  ];

  // Handle layout changes and persist to storage
  const handleLayoutChange = (newLayout) => {
    setLayout(newLayout);
    // Save to localStorage for frontend persistence
    localStorage.setItem('widget_layout', JSON.stringify(newLayout));
    // Also send to backend API to persist to SQLite
    persistLayoutToDatabase(newLayout);
  };

  // API call to save layout to SQLite
  const persistLayoutToDatabase = async (layoutData) => {
    try {
      await fetch('/api/dashboard/layout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ layout: layoutData }),
      });
    } catch (error) {
      console.error('Failed to persist layout:', error);
    }
  };

  // Responsive breakpoints
  const breakpoints = {
    lg: 1200,
    md: 996,
    sm: 768,
    xs: 480,
    xxs: 0,
  };

  const cols = {
    lg: 12,
    md: 10,
    sm: 6,
    xs: 4,
    xxs: 2,
  };

  return (
    <div className="dashboard-container">
      <ResponsiveGridLayout
        className="layout"
        layouts={{ lg: layout, md: layout, sm: layout, xs: layout, xxs: layout }}
        breakpoints={breakpoints}
        cols={cols}
        rowHeight={60}
        width={1200}
        isDraggable={true}
        isResizable={true}
        compactType="vertical"
        preventCollision={false}
        useCSSTransforms={true}
        onLayoutChange={handleLayoutChange}
        draggableHandle=".drag-handle"
      >
        {Object.entries(widgets).map(([id, widget]) => (
          <div key={id} className="widget">
            <div className="drag-handle">
              ⋮⋮ {widget.title}
            </div>
            <div className="widget-content">
              {widget.content}
            </div>
          </div>
        ))}
      </ResponsiveGridLayout>
    </div>
  );
}
```

### CSS Styling

```css
.dashboard-container {
  width: 100%;
  padding: 20px;
}

.layout {
  background-color: #f5f5f5;
  border-radius: 8px;
}

.widget {
  background: white;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  display: flex;
  flex-direction: column;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.drag-handle {
  padding: 12px;
  cursor: move;
  background: #f9f9f9;
  border-bottom: 1px solid #e0e0e0;
  font-weight: 600;
  user-select: none;
}

.widget-content {
  flex: 1;
  padding: 16px;
  overflow: auto;
}

/* Resize handle styling */
.react-grid-item > .react-resizable-handle {
  background: url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAiIGhlaWdodD0iMTAiIHZpZXdCb3g9IjAgMCAxMCAxMCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPGNpcmNsZSBjeD0iMiIgY3k9IjIiIHI9IjEiIGZpbGw9IiNhYWEiLz4KPGNpcmNsZSBjeD0iNSIgY3k9IjIiIHI9IjEiIGZpbGw9IiNhYWEiLz4KPGNpcmNsZSBjeD0iOCIgY3k9IjIiIHI9IjEiIGZpbGw9IiNhYWEiLz4KPGNpcmNsZSBjeD0iMiIgY3k9IjUiIHI9IjEiIGZpbGw9IiNhYWEiLz4KPGNpcmNsZSBjeD0iNSIgY3k9IjUiIHI9IjEiIGZpbGw9IiNhYWEiLz4KPGNpcmNsZSBjeD0iOCIgY3k9IjUiIHI9IjEiIGZpbGw9IiNhYWEiLz4KPGNpcmNsZSBjeD0iMiIgY3k9IjgiIHI9IjEiIGZpbGw9IiNhYWEiLz4KPGNpcmNsZSBjeD0iNSIgY3k9IjgiIHI9IjEiIGZpbGw9IiNhYWEiLz4KPGNpcmNsZSBjeD0iOCIgY3k9IjgiIHI9IjEiIGZpbGw9IiNhYWEiLz4KPC9zdmc+') no-repeat center;
  background-size: 10px;
  position: absolute;
  right: 0;
  bottom: 0;
  cursor: se-resize;
  padding: 0 8px 8px 0;
}

.react-grid-item.react-grid-placeholder {
  background: rgba(33, 150, 243, 0.1);
  border: 2px dashed rgba(33, 150, 243, 0.5);
  border-radius: 4px;
  opacity: 0.2;
  z-index: 2;
  transition: all 100ms ease;
}

.react-grid-item.static {
  background: #f5f5f5;
  opacity: 0.8;
}

.react-grid-item.static .drag-handle {
  cursor: default;
}
```

### Backend Integration (Express/Node.js)

```javascript
// Save layout to SQLite
app.post('/api/dashboard/layout', async (req, res) => {
  const { layout, userId } = req.body;

  try {
    // Convert layout array to JSON string for storage
    const layoutJson = JSON.stringify(layout);

    // Save to database
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO dashboard_layouts (user_id, layout_data, updated_at)
      VALUES (?, ?, datetime('now'))
    `);

    stmt.run(userId, layoutJson);

    res.json({ success: true, message: 'Layout saved' });
  } catch (error) {
    console.error('Layout save error:', error);
    res.status(500).json({ error: 'Failed to save layout' });
  }
});

// Load layout from SQLite
app.get('/api/dashboard/layout', async (req, res) => {
  const { userId } = req.query;

  try {
    const result = db.prepare(
      'SELECT layout_data FROM dashboard_layouts WHERE user_id = ?'
    ).get(userId);

    if (!result) {
      return res.json({ layout: null });
    }

    const layout = JSON.parse(result.layout_data);
    res.json({ layout });
  } catch (error) {
    console.error('Layout load error:', error);
    res.status(500).json({ error: 'Failed to load layout' });
  }
});
```

---

## INTEGRATION NOTES

### For Launchpad Specifically

#### 1. **Layout Data Structure (for SQLite)**
```sql
CREATE TABLE dashboard_layouts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  layout_data TEXT NOT NULL,  -- JSON string from react-grid-layout
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id)
);

CREATE INDEX idx_dashboard_layouts_user ON dashboard_layouts(user_id);
```

#### 2. **Layout JSON Format** (what gets stored in SQLite)
```json
[
  {
    "i": "widget-1",
    "x": 0,
    "y": 0,
    "w": 4,
    "h": 3,
    "static": false
  },
  {
    "i": "widget-2",
    "x": 4,
    "y": 0,
    "w": 4,
    "h": 3,
    "static": false
  }
]
```

#### 3. **React Component Integration**
- Install: `npm install react-grid-layout @types/react-grid-layout`
- Use `WidthProvider` wrapper for auto-width calculation
- Set `isDraggable={true}` and `isResizable={true}` for interactivity
- Use `draggableHandle=".drag-handle"` to specify drag targets
- Call `onLayoutChange` callback to persist to database

#### 4. **Configuration for 10-20 Widgets**
```javascript
const config = {
  breakpoints: { lg: 1200, md: 996, sm: 768, xs: 480, xxs: 0 },
  cols: { lg: 12, md: 10, sm: 6, xs: 4, xxs: 2 },
  rowHeight: 60,
  compactType: 'vertical', // 'vertical' | 'horizontal' | null
  preventCollision: false,
  useCSSTransforms: true,
  margin: [10, 10],
};
```

#### 5. **Touch Support (Mobile)**
- **Current limitation**: Native HTML5 drag-and-drop doesn't support touch events well
- **Solution for Launchpad**: Use touch-punch polyfill or implement custom touch handlers:

```bash
npm install jquery-touch-punch
```

```javascript
// For better mobile support, use this wrapper:
import 'jquery-touch-punch'; // Enables touch support

// Or use custom React hook for touch events
const useTouchDrag = () => {
  // Custom implementation if needed
};
```

#### 6. **Performance Optimization (10-20 widgets)**
```javascript
// Memoize widget components to prevent unnecessary re-renders
const Widget = React.memo(({ id, data }) => {
  return <div className="widget">{data.content}</div>;
});

// Use useMemo for layout calculations
const optimizedLayout = useMemo(() => layout, [layout]);
```

---

## ALTERNATIVES CONSIDERED

### 1. **gridstack.js** (Strong Alternative for Mobile)
**Status**: Modern TypeScript, active maintenance (v12.4.1+ in 2025)
**Pros**:
- Native touch support out-of-the-box (v6+)
- Grid-based with column/row configuration
- No external dependencies (unlike older versions)
- Pure JavaScript/TypeScript, framework-agnostic
- Active community and recent updates

**Cons**:
- React integration requires wrapper (not first-class React)
- Less seamless with React lifecycle/hooks
- Smaller npm ecosystem vs react-grid-layout
- Requires additional TypeScript setup

**Bundle Size**: ~20 KB gzipped
**Recommendation**: Use if you need robust mobile/touch support and can accept wrapper complexity

**Sources**:
- [Gridstack.js GitHub](https://github.com/gridstack/gridstack.js)
- [Gridstack.js Docs](https://gridstackjs.com/)
- [Gridstack v12.2.1+ Release Notes](https://gridstackjs.com/doc/html/classes/GridStack.html)

---

### 2. **@dnd-kit/core + @dnd-kit/sortable** (For Custom Control)
**Status**: Modern, lightweight, actively maintained
**Pros**:
- Very lightweight (10 KB core, 12 KB sortable)
- Excellent performance with 1000+ items
- React 18+ optimized
- Highly customizable
- Good accessibility support

**Cons**:
- No built-in grid layout (must implement yourself)
- No resize support (must add separately)
- Steeper learning curve
- Requires more custom code for dashboard scenario
- Layout persistence not built-in

**Bundle Size**: ~12 KB gzipped (core only)
**React Hooks**: ✅ Full hooks support
**Performance**: ⭐⭐⭐⭐⭐ (best in class)

**Recommendation**: Use if you want ultra-lightweight solution and can implement grid layout yourself. Better for Kanban boards than widget dashboards.

**Sources**:
- [dnd-kit Documentation](https://docs.dndkit.com/)
- [GitHub - clauderic/dnd-kit](https://github.com/clauderic/dnd-kit)
- [dnd-kit npm Package](https://www.npmjs.com/package/@dnd-kit/core)

---

### 3. **react-beautiful-dnd** (❌ NOT RECOMMENDED - Deprecated)
**Status**: ❌ **ARCHIVED** as of August 2025 (Read-only repository)
**Reason for Deprecation**: Atlassian deprecated in 2022, archived in 2025

**Replacement**: Use `@hello-pangea/dnd` if you have existing react-beautiful-dnd code
- Drop-in replacement (find-and-replace imports)
- Active community maintenance
- Same API surface

**Recommendation**: Do NOT use for new projects. Use @hello-pangea/dnd only if migrating legacy code.

**Sources**:
- [GitHub Issue #2672 - react-beautiful-dnd Deprecated](https://github.com/atlassian/react-beautiful-dnd/issues/2672)
- [@hello-pangea/dnd npm](https://www.npmjs.com/package/@hello-pangea/dnd)

---

### 4. **pragmatic-drag-and-drop** (Atlassian's New Solution)
**Status**: Active development, modern headless approach
**Pros**:
- Headless (no UI constraints imposed)
- Powers Trello, Jira, Confluence
- Framework-agnostic (React, Vue, Svelte, etc.)
- Modern vanilla JS approach
- Strong Atlassian backing

**Cons**:
- Requires building all UI/grid logic yourself
- Less mature than react-grid-layout (newer project)
- Smaller ecosystem
- No built-in grid layout
- No resize support
- More complex setup for dashboard scenario

**Bundle Size**: ~15 KB gzipped (core)
**Recommendation**: Use for highly customized drag-drop experiences. Too low-level for a widget dashboard use case.

**Sources**:
- [GitHub - atlassian/pragmatic-drag-and-drop](https://github.com/atlassian/pragmatic-drag-and-drop)
- [Pragmatic DnD Docs](https://atlassian.design/components/pragmatic-drag-and-drop/)

---

## FEATURE COMPARISON TABLE

| Feature | react-grid-layout | gridstack.js | @dnd-kit/core | pragmatic-dnd | react-beautiful-dnd |
|---------|-------------------|--------------|----------------|---------------|-------------------|
| **Grid Layout** | ✅ Built-in | ✅ Built-in | ❌ Manual | ❌ Manual | ❌ List-only |
| **Resize Support** | ✅ Built-in | ✅ Built-in | ❌ No | ❌ No | ❌ No |
| **React 18+** | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Yes | ⚠️ Limited |
| **Touch Support** | ⚠️ Limited | ✅ Native v6+ | ⚠️ Manual | ⚠️ Manual | ⚠️ Manual |
| **Bundle Size** | 25 KB | 20 KB | 12 KB | 15 KB | 28 KB |
| **Responsive** | ✅ Yes | ✅ Yes | ⚠️ Manual | ⚠️ Manual | ❌ No |
| **Layout Persistence** | ✅ JSON | ✅ JSON | ❌ No | ❌ No | ❌ No |
| **Community Size** | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐ | ❌ Deprecated |
| **Maintenance** | ✅ Active | ✅ Active | ✅ Active | ✅ Active | ❌ Archived |
| **Performance (10-20 items)** | ✅ Excellent | ✅ Excellent | ✅⭐ Best | ✅ Good | ⚠️ Fair |

---

## IMPLEMENTATION CHECKLIST

- [ ] Install `react-grid-layout@1.4.4` and TypeScript types
- [ ] Create dashboard layout component with ResponsiveGridLayout
- [ ] Implement `onLayoutChange` callback
- [ ] Add localStorage persistence for client-side caching
- [ ] Create backend API endpoints for SQLite persistence
- [ ] Create dashboard_layouts table in SQLite database
- [ ] Implement layout loading on component mount
- [ ] Style widgets with CSS (handles, placeholders, etc.)
- [ ] Add touch support polyfill if targeting mobile
- [ ] Test with 10-20 widgets for performance
- [ ] Add error handling for layout load/save failures
- [ ] Implement undo/redo for layout changes (optional)
- [ ] Add keyboard shortcuts for accessibility (optional)

---

## RECOMMENDED SETUP SCRIPT

```bash
#!/bin/bash

# Install dependencies
npm install react-grid-layout@1.4.4 react-resizable@3.0.5
npm install --save-dev @types/react-grid-layout

# For mobile/touch support
npm install jquery-touch-punch

# Optional: For better resize handle styling
npm install react-icons

echo "✅ Dependencies installed successfully"
echo ""
echo "Next steps:"
echo "1. Create src/components/WidgetDashboard.tsx"
echo "2. Import ResponsiveGridLayout from react-grid-layout"
echo "3. Create src/styles/dashboard.css"
echo "4. Set up backend API endpoints for layout persistence"
```

---

## REFERENCES & SOURCES

- [react-grid-layout GitHub](https://github.com/react-grid-layout/react-grid-layout)
- [react-grid-layout npm](https://www.npmjs.com/package/react-grid-layout)
- [gridstack.js Official Site](https://gridstackjs.com/)
- [gridstack.js GitHub](https://github.com/gridstack/gridstack.js)
- [dnd-kit Documentation](https://docs.dndkit.com/)
- [Pragmatic Drag and Drop](https://atlassian.design/components/pragmatic-drag-and-drop/)
- [Medium: Building Customizable Dashboard Widgets](https://medium.com/@antstack/building-customizable-dashboard-widgets-using-react-grid-layout-234f7857c124)
- [Top 5 React Drag-and-Drop Libraries 2025](https://puckeditor.com/blog/top-5-drag-and-drop-libraries-for-react)
- [Best React Drag and Drop Libraries 2025](https://zoer.ai/posts/zoer/best-react-drag-drop-libraries-comparison)

---

## CONCLUSION

**For Launchpad's use case (free-form widget dashboard, 10-20 widgets, React 18+, layout persistence to SQLite):**

✅ **PRIMARY CHOICE**: `react-grid-layout` v1.4.4+
- Grid + free-form positioning
- Resize handles included
- Perfect React 18 compatibility
- Easy JSON serialization for SQLite
- Proven production-ready
- Large community support

⚠️ **SECONDARY CHOICE**: `gridstack.js` (if mobile touch is critical)
- Better native touch support
- Modern TypeScript codebase
- Requires React wrapper component

❌ **NOT RECOMMENDED**: @dnd-kit/core (too low-level), react-beautiful-dnd (deprecated)

Implement using the code examples above and you'll have a production-ready widget dashboard in hours.
