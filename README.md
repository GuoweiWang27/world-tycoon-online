# 环球大亨在线版

2—8 人跨网络房间制大富翁游戏。房主创建房间后复制邀请链接，朋友无需同一 Wi-Fi，打开链接、填写名字即可加入。

正式地址：<https://guoweiwang27.github.io/world-tycoon-online/>

GitHub Pages 版本使用浏览器端公共 MQTT 中继，不需要运行本项目服务端；房主页面需要保持打开。若部署到支持 WebSocket 的 Node.js 服务器，会自动优先使用实时连接。

## 本地运行

```powershell
npm install
npm start
```

打开 `http://localhost:4173`。

## 公网分享

正式站点会直接生成带房间号的邀请链接。如需自行部署，可上传仓库中的静态文件；内置服务端仍可用于本地或支持 WebSocket 的托管环境。
