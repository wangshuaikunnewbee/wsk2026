const fs = require('fs');
const path = require('path');

// Read TopoJSON data for proper conversion
const topoData = JSON.parse(fs.readFileSync(path.join(__dirname, 'countries-110m.json'), 'utf8'));
const s = topoData.transform.scale, t = topoData.transform.translate;

function decodeArc(ai) {
  const arc = topoData.arcs[ai < 0 ? ~ai : ai];
  const pts = [];
  let x = 0, y = 0;
  for (const p of arc) { x += p[0]; y += p[1]; pts.push([x*s[0]+t[0], y*s[1]+t[1]]); }
  if (ai < 0) pts.reverse();
  return pts;
}

function decodeGeom(g) {
  if (g.type === 'Polygon') return g.arcs.map(ring => Array.isArray(ring) ? ring.map(decodeArc) : [decodeArc(ring)]);
  if (g.type === 'MultiPolygon') return g.arcs.map(poly => poly.map(ring => Array.isArray(ring) ? ring.map(decodeArc) : [decodeArc(ring)]));
  return [];
}

const features = topoData.objects.countries.geometries.map(g => ({id: g.id, type: g.type, coords: decodeGeom(g)}));

// Generate border lines (all rings)
const borderLines = [];
for (const f of features) {
  if (f.type === 'Polygon') {
    for (const ring of f.coords) {
      const merged = [];
      for (const arc of ring) { for (const p of arc) merged.push(Math.round(p[0]*100)/100, Math.round(p[1]*100)/100); }
      if (merged.length >= 6) borderLines.push(merged);
    }
  } else if (f.type === 'MultiPolygon') {
    for (const poly of f.coords) {
      for (const ring of poly) {
        const merged = [];
        for (const arc of ring) { for (const p of arc) merged.push(Math.round(p[0]*100)/100, Math.round(p[1]*100)/100); }
        if (merged.length >= 6) borderLines.push(merged);
      }
    }
  }
}

// Generate country polygon data for filling
const countriesData = [];
for (const f of features) {
  const polys = [];
  if (f.type === 'Polygon') {
    for (const ring of f.coords) {
      const merged = [];
      for (const arc of ring) { for (const p of arc) merged.push(Math.round(p[0]*100)/100, Math.round(p[1]*100)/100); }
      if (merged.length >= 6) polys.push(merged);
    }
  } else if (f.type === 'MultiPolygon') {
    for (const poly of f.coords) {
      for (const ring of poly) {
        const merged = [];
        for (const arc of ring) { for (const p of arc) merged.push(Math.round(p[0]*100)/100, Math.round(p[1]*100)/100); }
        if (merged.length >= 6) polys.push(merged);
      }
    }
  }
  if (polys.length > 0) countriesData.push({ i: f.id || '', p: polys });
}

const bordersJson = JSON.stringify(borderLines);
const countriesJson = JSON.stringify(countriesData);

// Country name mapping
const countryNames = {
  "004":"阿富汗","008":"阿尔巴尼亚","012":"阿尔及利亚","016":"美属萨摩亚",
  "020":"安道尔","024":"安哥拉","028":"安提瓜和巴布达","031":"阿塞拜疆",
  "032":"阿根廷","036":"澳大利亚","040":"奥地利","044":"巴哈马",
  "048":"巴林","050":"孟加拉国","051":"亚美尼亚","052":"巴巴多斯",
  "056":"比利时","060":"百慕大","064":"不丹","068":"玻利维亚",
  "070":"波黑","072":"博茨瓦纳","076":"巴西","084":"伯利兹",
  "090":"所罗门群岛","096":"文莱","100":"保加利亚","104":"缅甸",
  "108":"布隆迪","112":"白俄罗斯","116":"柬埔寨","120":"喀麦隆",
  "124":"加拿大","132":"佛得角","140":"中非共和国","144":"斯里兰卡",
  "148":"乍得","152":"智利","156":"中国","158":"中国台湾",
  "170":"哥伦比亚","174":"科摩罗","178":"刚果（布）","180":"刚果（金）",
  "184":"库克群岛","188":"哥斯达黎加","191":"克罗地亚","192":"古巴",
  "196":"塞浦路斯","203":"捷克","204":"贝宁","208":"丹麦",
  "212":"多米尼克","214":"多米尼加","218":"厄瓜多尔","222":"萨尔瓦多",
  "226":"赤道几内亚","231":"埃塞俄比亚","232":"厄立特里亚","233":"爱沙尼亚",
  "234":"法罗群岛","238":"福克兰群岛","242":"斐济","246":"芬兰",
  "250":"法国","254":"法属圭亚那","258":"法属波利尼西亚","262":"吉布提",
  "266":"加蓬","268":"格鲁吉亚","270":"冈比亚","275":"巴勒斯坦",
  "276":"德国","288":"加纳","296":"基里巴斯","300":"希腊",
  "304":"格陵兰","308":"格林纳达","320":"危地马拉","324":"几内亚",
  "328":"圭亚那","332":"海地","340":"洪都拉斯","344":"中国香港",
  "348":"匈牙利","352":"冰岛","356":"印度","360":"印度尼西亚",
  "364":"伊朗","368":"伊拉克","372":"爱尔兰","376":"以色列",
  "380":"意大利","384":"科特迪瓦","388":"牙买加","392":"日本",
  "398":"哈萨克斯坦","400":"约旦","404":"肯尼亚","408":"朝鲜",
  "410":"韩国","414":"科威特","417":"吉尔吉斯斯坦","418":"老挝",
  "422":"黎巴嫩","426":"莱索托","428":"拉脱维亚","430":"利比里亚",
  "434":"利比亚","438":"列支敦士登","440":"立陶宛","442":"卢森堡",
  "446":"中国澳门","450":"马达加斯加","454":"马拉维","458":"马来西亚",
  "462":"马尔代夫","466":"马里","470":"马耳他","478":"毛里塔尼亚",
  "480":"毛里求斯","484":"墨西哥","492":"摩纳哥","496":"蒙古",
  "498":"摩尔多瓦","499":"黑山","504":"摩洛哥","508":"莫桑比克",
  "512":"阿曼","516":"纳米比亚","520":"瑙鲁","524":"尼泊尔",
  "528":"荷兰","540":"新喀里多尼亚","548":"瓦努阿图","554":"新西兰",
  "558":"尼加拉瓜","562":"尼日尔","566":"尼日利亚","570":"纽埃",
  "578":"挪威","583":"密克罗尼西亚","585":"帕劳","586":"巴基斯坦",
  "591":"巴拿马","598":"巴布亚新几内亚","600":"巴拉圭","604":"秘鲁",
  "608":"菲律宾","616":"波兰","620":"葡萄牙","624":"几内亚比绍",
  "626":"东帝汶","630":"波多黎各","634":"卡塔尔","642":"罗马尼亚",
  "643":"俄罗斯","646":"卢旺达","682":"沙特阿拉伯","686":"塞内加尔",
  "688":"塞尔维亚","690":"塞舌尔","694":"塞拉利昂","702":"新加坡",
  "703":"斯洛伐克","704":"越南","705":"斯洛文尼亚","706":"索马里",
  "710":"南非","716":"津巴布韦","724":"西班牙","728":"南苏丹",
  "729":"苏丹","732":"西撒哈拉","740":"苏里南","748":"斯威士兰",
  "752":"瑞典","756":"瑞士","760":"叙利亚","762":"塔吉克斯坦",
  "764":"泰国","768":"多哥","776":"汤加","780":"特立尼达和多巴哥",
  "784":"阿联酋","788":"突尼斯","792":"土耳其","795":"土库曼斯坦",
  "798":"图瓦卢","800":"乌干达","804":"乌克兰","807":"北马其顿",
  "818":"埃及","826":"英国","834":"坦桑尼亚","840":"美国",
  "854":"布基纳法索","858":"乌拉圭","860":"乌兹别克斯坦","862":"委内瑞拉",
  "876":"瓦利斯和富图纳","882":"萨摩亚","887":"也门","894":"赞比亚",
  "-99":"北塞浦路斯","900":"科索沃"
};
const namesJson = JSON.stringify(countryNames);

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>3D 地球仪</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      background: #030812;
      color: #e0e0e0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      overflow: hidden;
      width: 100vw;
      height: 100vh;
    }
    canvas { display: block; }
    .title {
      position: absolute; top: 24px; left: 32px; z-index: 10; pointer-events: none;
    }
    .title h1 {
      font-size: 26px; font-weight: 600; color: #fff; letter-spacing: 2px;
      text-shadow: 0 0 20px rgba(0,180,255,0.4);
    }
    .title p {
      font-size: 12px; color: rgba(255,255,255,0.4); margin-top: 5px; letter-spacing: 1px;
    }
    .hints {
      position: absolute; bottom: 24px; left: 50%; transform: translateX(-50%);
      z-index: 10; display: flex; gap: 20px; pointer-events: none;
    }
    .hints span {
      font-size: 12px; color: rgba(255,255,255,0.35);
      background: rgba(255,255,255,0.04); padding: 5px 12px; border-radius: 16px;
      border: 1px solid rgba(255,255,255,0.06);
    }
    .tooltip {
      position: absolute; display: none;
      background: rgba(0,15,30,0.92); border: 1px solid #00b4ff; border-radius: 8px;
      padding: 10px 16px; color: #fff; font-size: 14px;
      pointer-events: none; z-index: 100;
      box-shadow: 0 0 16px rgba(0,180,255,0.25); text-align: center; white-space: nowrap;
    }
    .tooltip .name { font-size: 16px; font-weight: 600; }
    .tooltip .code { font-size: 11px; color: #00b4ff; margin-top: 3px; }
  </style>
</head>
<body>
  <div class="title">
    <h1>🌍 3D 地球仪</h1>
    <p>Interactive Globe · 双击即可运行</p>
  </div>
  <div class="hints">
    <span>🖱️ 拖拽旋转</span>
    <span>🔄 滚轮缩放</span>
    <span>👆 悬停查看国家</span>
  </div>
  <div class="tooltip" id="tooltip">
    <div class="name" id="tooltipName"></div>
    <div class="code" id="tooltipCode"></div>
  </div>

  <!-- 用传统script标签加载Three.js，兼容file://协议 -->
  <script src="https://unpkg.com/three@0.160.0/build/three.min.js"></script>
  <script src="https://unpkg.com/three@0.160.0/examples/js/controls/OrbitControls.js"></script>

  <script>
  (function() {
    'use strict';

    // === 内嵌国家边界数据（从Natural Earth 110m转换） ===
    var BORDERS = ${bordersJson};
    var COUNTRIES = ${countriesJson};
    var COUNTRY_NAMES = ${namesJson};

    // === 场景初始化 ===
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 0.5, 3);

    var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x030812, 1);
    document.body.appendChild(renderer.domElement);

    // === 控制器 ===
    var controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.minDistance = 1.3;
    controls.maxDistance = 8;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.4;
    controls.enablePan = false;

    // === 灯光 ===
    scene.add(new THREE.AmbientLight(0x334466, 1.5));
    var dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(5, 3, 5);
    scene.add(dirLight);
    var backLight = new THREE.DirectionalLight(0x0044aa, 0.5);
    backLight.position.set(-5, -2, -5);
    scene.add(backLight);

    // === 地球球体 ===
    var RADIUS = 1;
    var globeGeo = new THREE.SphereGeometry(RADIUS, 64, 64);
    var globeMat = new THREE.MeshPhongMaterial({
      color: 0x0a1e3a, transparent: true, opacity: 0.95, shininess: 20,
    });
    var globe = new THREE.Mesh(globeGeo, globeMat);
    scene.add(globe);

    // === 经纬度 → 球面坐标 ===
    function latLngToVec3(lat, lng, r) {
      var phi = (90 - lat) * (Math.PI / 180);
      var theta = (lng + 180) * (Math.PI / 180);
      return new THREE.Vector3(
        -r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi),
        r * Math.sin(phi) * Math.sin(theta)
      );
    }

    // === 绘制国家边界线 ===
    var borderMat = new THREE.LineBasicMaterial({
      color: 0x00d4ff, transparent: true, opacity: 0.75, linewidth: 1,
    });

    for (var b = 0; b < BORDERS.length; b++) {
      var lineData = BORDERS[b];
      var pts = [];
      for (var i = 0; i < lineData.length; i += 2) {
        pts.push(latLngToVec3(lineData[i + 1], lineData[i], RADIUS + 0.003));
      }
      if (pts.length >= 2) {
        var geo = new THREE.BufferGeometry().setFromPoints(pts);
        scene.add(new THREE.Line(geo, borderMat));
      }
    }

    // === 绘制国家填充多边形 ===
    function countryColor(id) {
      var numId = parseInt(id) || 0;
      var hue = (numId * 37) % 360;
      var sat = 35 + (numId % 3) * 8;
      var light = 15 + (numId % 5) * 3;
      return new THREE.Color('hsl(' + hue + ',' + sat + '%,' + light + '%)');
    }

    // 简单扇形三角化（适用于凸多边形和简单凹多边形）
    function fanTriangulate(pointCount) {
      var indices = [];
      for (var i = 1; i < pointCount - 1; i++) {
        indices.push(0, i, i + 1);
      }
      return indices;
    }

    var countryMeshes = [];

    for (var c = 0; c < COUNTRIES.length; c++) {
      var country = COUNTRIES[c];
      var id = country.i;
      var polygons = country.p;

      for (var pi = 0; pi < polygons.length; pi++) {
        var polyData = polygons[pi];
        if (polyData.length < 6) continue;

        var coords3D = [];
        for (var j = 0; j < polyData.length; j += 2) {
          coords3D.push(latLngToVec3(polyData[j + 1], polyData[j], RADIUS + 0.002));
        }

        var positions = [];
        for (var k = 0; k < coords3D.length; k++) {
          positions.push(coords3D[k].x, coords3D[k].y, coords3D[k].z);
        }

        var indices = fanTriangulate(coords3D.length);
        if (indices.length < 3) continue;

        var geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();

        var material = new THREE.MeshPhongMaterial({
          color: countryColor(id),
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
          shininess: 10,
        });

        var mesh = new THREE.Mesh(geometry, material);
        mesh.userData = { id: id, name: COUNTRY_NAMES[id] || ('未知 (' + id + ')') };
        scene.add(mesh);
        countryMeshes.push(mesh);
      }
    }

    // === 大气层光晕 ===
    var atmoGeo = new THREE.SphereGeometry(RADIUS * 1.15, 64, 64);
    var atmoMat = new THREE.ShaderMaterial({
      vertexShader: [
        'varying vec3 vNormal;',
        'void main() {',
        '  vNormal = normalize(normalMatrix * normal);',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'
      ].join('\\n'),
      fragmentShader: [
        'varying vec3 vNormal;',
        'void main() {',
        '  float intensity = pow(0.65 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.0);',
        '  gl_FragColor = vec4(0.0, 0.6, 1.0, 1.0) * intensity;',
        '}'
      ].join('\\n'),
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
    });
    scene.add(new THREE.Mesh(atmoGeo, atmoMat));

    // === 星空背景 ===
    var starsGeo = new THREE.BufferGeometry();
    var starsCount = 3000;
    var starsPos = new Float32Array(starsCount * 3);
    for (var si = 0; si < starsCount * 3; si++) {
      starsPos[si] = (Math.random() - 0.5) * 100;
    }
    starsGeo.setAttribute('position', new THREE.Float32BufferAttribute(starsPos, 3));
    scene.add(new THREE.Points(starsGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.05, transparent: true, opacity: 0.8 })));

    // === Raycaster 悬停交互 ===
    var raycaster = new THREE.Raycaster();
    var mouse = new THREE.Vector2();
    var tooltip = document.getElementById('tooltip');
    var tooltipName = document.getElementById('tooltipName');
    var tooltipCode = document.getElementById('tooltipCode');
    var hoveredMesh = null;
    var originalColor = null;

    window.addEventListener('mousemove', function(event) {
      mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
      mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      var intersects = raycaster.intersectObjects(countryMeshes);

      if (hoveredMesh && originalColor) {
        hoveredMesh.material.color.copy(originalColor);
        hoveredMesh.material.opacity = 0.85;
        hoveredMesh = null;
        originalColor = null;
      }

      if (intersects.length > 0) {
        var mesh = intersects[0].object;
        if (mesh.userData && mesh.userData.name) {
          hoveredMesh = mesh;
          originalColor = mesh.material.color.clone();
          mesh.material.color.set(0x44aaff);
          mesh.material.opacity = 1.0;
          tooltipName.textContent = mesh.userData.name;
          tooltipCode.textContent = '代码: ' + mesh.userData.id;
          tooltip.style.display = 'block';
          tooltip.style.left = (event.clientX + 15) + 'px';
          tooltip.style.top = (event.clientY - 10) + 'px';
          controls.autoRotate = false;
        }
      } else {
        tooltip.style.display = 'none';
        controls.autoRotate = true;
      }
    });

    // === 窗口调整 ===
    window.addEventListener('resize', function() {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // === 动画循环 ===
    function animate() {
      requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    }
    animate();
  })();
  </script>
</body>
</html>`;

fs.writeFileSync(path.join(__dirname, 'index.html'), html, 'utf8');
console.log('HTML generated! Size:', (html.length / 1024).toFixed(1), 'KB');
