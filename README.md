# GH18 · 高低双脊大跨结构数字展馆

由《大跨结构_高低双脊_结构版(4).blend》制作的独立静态展示网站，使用 Blender 5.3 EEVEE 渲染，并以 Three.js 提供实时可旋转三维模型。

## 页面内容

- 首屏结构体系主视觉
- 5 张 1800 × 1200 Blender 工程相机渲染图与灯箱图册
- 65,918 三角面的实时 GLB 模型：旋转、缩放、平移、自动旋转、线框模式、整体/端面/俯视机位
- 主拱、副拱、纵向系杆、柱网、拉杆与节点等结构体系说明
- 构件截面速查表
- 原始 Blender 工程下载

## 目录

- `index.html`：页面结构
- `styles.css`：深色工程展馆主题与响应式布局
- `app.js`：Three.js 查看器、图册灯箱、滚动动效
- `assets/renders/`：五张 Blender 高清渲染图
- `assets/model/high_low_ridge_structure.glb`：实时三维模型
- `assets/download/`：原始 `.blend` 工程
- `vendor/`：本地 Three.js 运行库，无外部 CDN 依赖

## 本地运行

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

浏览器打开 `http://127.0.0.1:8000/`。页面使用 ES Module，不能直接双击 `index.html`。

## 模型说明

模型为结构体系展示数字样机，不作为施工图、结构计算书或节点深化文件使用。
