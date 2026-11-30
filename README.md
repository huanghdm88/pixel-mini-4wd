# PIXEL MINI 4WD

**一款可以在浏览器里玩的体素四驱赛车游戏。** 从旋转镜头中看赛道逐层搭好，选一台车，在八条赛道上与四台 AI 赛车竞速。冲线后可以从低机位、赛道旁和俯拍视角回看精彩片段。

*A browser-based voxel Mini 4WD racer with eight circuits, five signature moves, and cinematic race highlights.*

[在线试玩 PIXEL MINI 4WD](https://magnum-sprite-studio.vercel.app/)

![里约海岸赛道，旋风冲锋从车群上方飞跃](docs/cyclone-surge.webp)

## 从搭建赛道到冲线

1. **选赛道**。在 **Grand Prix** 选一条赛道。可通过 **Edit circuit screens** 给沿途屏幕换上自己的标题、副标题、强调色和图片。设计按赛道保存在当前浏览器。
2. **选赛车**。点 **Choose car** 进入车库，可以旋转看车并了解专属必杀。默认开启 **Auto throttle**，也可以关掉后自己控制油门。
3. **发车**。点 **Start race**。镜头从地基开始随赛场逐层搭建而旋转，再进入发车倒计时。三圈比赛中，能量满时可以发动必杀。
4. **看回放**。冲线后自动播放集锦，配合赛道边、低机位和俯拍等视角回看起跑、超车、弯道、必杀和终点片段。

<table>
  <tr>
    <td><img src="docs/circuit-construction.webp" alt="体素堆叠开场中的里约海岸发车区"><br><strong>里约海岸的体素搭建开场</strong></td>
    <td><img src="docs/trackside-replay.webp" alt="赛道旁的回放镜头跟随车群驶出首个弯道"><br><strong>冲线后的赛道旁回放</strong></td>
  </tr>
</table>

## 五台赛车

<table>
  <tr>
    <td width="50%"><img src="docs/cyclone-magnum.webp" alt="旋风冲锋单车介绍，前后两个角度"><br><strong>旋风冲锋 · Cyclone Magnum</strong><br><em>Cyclone Surge</em> 持续 2.15 秒。加速升空，从同车道的对手上方飞过，飞行范围限制在赛道内。</td>
    <td width="50%"><img src="docs/hurricane-sonic.webp" alt="飓风音速单车介绍，前后两个角度"><br><strong>飓风音速 · Hurricane Sonic</strong><br><em>Hurricane Line</em> 持续 4.5 秒。自动走外侧入弯、贴弯心、向外出弯的路线，并提高过弯速度。</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/spin-cobra.webp" alt="眼镜蛇单车介绍，展示蓝色车身和上扬尾翼"><br><strong>眼镜蛇 · Spin Cobra</strong><br><em>Cobra Weave</em> 持续 4.8 秒。带电加速并弹开对手。必杀期间点按左转或右转可额外加速 0.34 秒，长按只触发一次。</td>
    <td width="50%"><img src="docs/proto-saber-evolution.webp" alt="进化者单车介绍，前后两个角度"><br><strong>进化者 · Proto-Saber Evolution</strong><br><em>Aero Shift</em> 持续 4.6 秒。护盾吸收撞击并稳住路线，充能速度比其他车高 30%。</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/neo-tridagger-zmc.webp" alt="Neo-Tridagger ZMC 单车介绍，前后两个角度"><br><strong>新三角箭 ZMC · Neo-Tridagger ZMC</strong><br><em>Canyon Burst</em> 持续 2.25 秒。发动时立刻给出五台车中最强的加速。</td>
    <td></td>
  </tr>
</table>

## 八条赛道

| 赛道 | 场景设定 | 光线 |
| --- | --- | --- |
| Rio Coast | 巴西海岸 | 白天 |
| Sakhir Desert | 巴林沙漠 | 黄昏 |
| Suzuka Esses | 日本技术型赛道 | 白天 |
| Shanghai Spiral | 中国技术型赛道 | 夜间 |
| Monte Carlo Harbor | 摩纳哥街道 | 黄昏 |
| Spa Ardennes | 比利时森林 | 白天 |
| Monza Park | 意大利高速赛道 | 白天 |
| Marina Bay | 新加坡街道 | 夜间 |

## 操作

| 操作 | 键盘 | 手机 |
| --- | --- | --- |
| 转向 | **A / D** 或 **← / →** | 左、右转向按钮 |
| 加速 / 刹车 | **W / S** 或 **↑ / ↓** | **GO / BRAKE** |
| 满能量时发动必杀 | **Space** | **POWER** |
| 切换比赛视角 | **Q** | 右上角相机按钮 |
| 暂停比赛 | **Esc** | 暂停按钮 |

比赛相机可切换 **Chase**、**Low chase** 和 **Wide**。浏览器需要一次点击或触摸才能开始播放声音时，可以先选赛道或点右上角扬声器。

## 本地运行

需要 Python 3 和支持 WebGL 2 的浏览器。游戏使用原生 JavaScript 模块和 Web Audio，克隆后用静态服务器打开即可。

```sh
git clone https://github.com/huanghdm88/pixel-mini-4wd.git
cd pixel-mini-4wd
python3 -m http.server 8000 --directory race
```

打开 [localhost:8000](http://localhost:8000/)。自托管时，将 `race/` 作为站点的静态根目录或子路径目录。

## 二次开发

| 文件 | 可以修改什么 |
| --- | --- |
| [赛车与物理](race/race-engine.mjs) | 车辆参数、必杀、碰撞、AI 与圈数逻辑 |
| [赛道配置](race/circuits.mjs) | 赛道路线、场景尺寸、地貌主题、灯光和比赛圈数 |
| [体素渲染](race/world-gl.mjs) | WebGL 体素渲染、车身、灯光和赛道动画 |
| [镜头](race/camera.mjs)和[回放](race/replay.mjs) | 开场运镜、比赛镜头及集锦 |
| [车辆清单](cars.json)和[车辆模型](models/) | 五台赛车的可编辑切片工厂，旋风冲锋工厂位于 [model.js](model.js) |
| [声音](race/audio.mjs)和[配乐生成器](tools/build_soundtrack.py) | 引擎声、轮胎声、界面反馈与原创配乐 |

修改切片工厂后，运行下面的命令更新比赛使用的模型模块。

```sh
python3 race/build_models.py
```

开源版附带车库、两首比赛曲和领奖台共四首原创配乐。已有 MP3 可直接播放。需要从合成谱生成时，使用带 `libmp3lame` 的 FFmpeg。

```sh
python3 tools/build_soundtrack.py race/assets/bgm
```

## 许可与致谢

本项目的原创代码、文档和素材采用 [MIT 许可](LICENSE)。Chakra Petch 字体保留 [SIL Open Font License 1.1](race/assets/ChakraPetch-OFL.txt)。这是受 Mini 4WD 与《四驱兄弟》启发的独立同人项目。素材来源和权利说明见[第三方声明](THIRD_PARTY_NOTICES.md)。
