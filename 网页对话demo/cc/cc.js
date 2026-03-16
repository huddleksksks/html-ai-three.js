import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

//------------------------------------------------------
// 动画控制变量
//------------------------------------------------------
let mixer = null, clock = new THREE.Clock(), isModelLoaded = false, actionsConfig = null;
let loadedAnimations = {};
const DEBUG_INFO = { modelLoaded: false, animationsLoaded: [], lastCommand: null, lastCommandResult: null };

function playAnimation(animName) {
    if (!isModelLoaded || !mixer) return { success: false, reasons: ['模型未加载完成'] };
    const action = loadedAnimations[animName];
    if (!action) return { success: false, reasons: [`未找到动画：${animName}`] };
    action.reset();
    action.setLoop(THREE.LoopOnce);
    action.play();
    DEBUG_INFO.lastCommand = animName;
    DEBUG_INFO.lastCommandResult = true;
    return { success: true, reasons: [`成功播放：${animName}`] };
}

function parseAICommands(reply) {
    if (!reply) return { cleanReply: '', commands: [] };
    const commands = [], commandRegex = /\[play:(\w+)\]/g;
    let match;
    while ((match = commandRegex.exec(reply)) !== null) commands.push(match[1]);
    const cleanReply = reply.replace(/\s*\[play:\w+\]/g, '').trim();
    return { cleanReply, commands };
}

function executeCommands(commands) {
    return commands.map(animName => ({ command: animName, ...playAnimation(animName) }));
}

//------------------------------------------------------
// 聊天功能
//------------------------------------------------------
const chatMessages = document.getElementById('chat-messages'), chatInput = document.getElementById('chat-input');
const MAX_MEMORY = 10;
let messageHistory = [], messageCount = 0;

function addMessage(text, isUser, isDebug = false) {
    const div = document.createElement('div');
    div.className = `message ${isUser ? 'user' : 'bot'} ${isDebug ? 'debug' : ''}`;
    div.textContent = text;
    if (isDebug) {
        div.style.fontSize = '12px';
        div.style.color = '#888';
        div.style.borderLeft = '3px solid #ff9800';
        div.style.paddingLeft = '10px';
    }
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function addLinkMessage(text, url) {
    const div = document.createElement('div');
    div.className = 'message bot';
    div.innerHTML = `${text}<br><a href="${url}" target="_blank">🔗 ${url}</a>`;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function addMemoryTip(remaining) {
    const tip = document.createElement('div');
    tip.className = 'memory-tip';
    tip.textContent = `📌 记忆：${remaining}/${MAX_MEMORY}`;
    chatMessages.appendChild(tip);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function askLink(type) {
    const links = {
        'Three.js 官方文档': 'https://threejs.org/docs/',
        '示例代码仓库': 'https://github.com/mrdoob/three.js/tree/master/examples',
        '教程视频': 'https://www.youtube.com/results?search_query=three.js+tutorial',
        '模型下载': 'https://sketchfab.com/models'
    };
    addMessage(`请问${type}相关的问题`, true);
    setTimeout(() => addLinkMessage(`这是${type}：`, links[type] || 'https://threejs.org/'), 300);
}

function showDebugInfo() {
    const lines = [
        '━━━━━━ 🔍 动画调试信息 ━━━━━━',
        `📦 模型加载：${isModelLoaded ? '✅' : '⏳'}`,
        `📦 动画：${Object.keys(loadedAnimations).join(', ') || '无'}`,
        `🔧 上次指令：${DEBUG_INFO.lastCommand || '无'}`,
        `🔧 执行：${DEBUG_INFO.lastCommandResult ? '✅' : '❌'}`,
        '━━━━━━━━━━━━━━━━━━━━━━━━'
    ];
    lines.forEach(line => addMessage(line, false, true));
}

//------------------------------------------------------
// 3D 场景初始化
//------------------------------------------------------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a1a);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.z = 8;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.getElementById('canvas-container').appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.6));
const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
dirLight.position.set(3, 3, 3);
scene.add(dirLight);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
controls.mouseButtons.MIDDLE = THREE.MOUSE.DOLLY;
controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;

//------------------------------------------------------
// 加载动作配置
//------------------------------------------------------
async function loadActionsConfig() {
    try {
        const response = await fetch('cc/actions.json');
        if (!response.ok) throw new Error(`加载失败：${response.status}`);
        actionsConfig = await response.json();
    } catch (error) {
        console.error('动作配置加载失败:', error);
    }
}
loadActionsConfig();

//------------------------------------------------------
// 加载 GLB 模型
//------------------------------------------------------
const loader = new GLTFLoader();
loader.load(
    'll.glb',
    (gltf) => {
        const model = gltf.scene;
        scene.add(model);

        if (gltf.animations && gltf.animations.length > 0) {
            mixer = new THREE.AnimationMixer(model);
            gltf.animations.forEach(clip => {
                loadedAnimations[clip.name] = mixer.clipAction(clip);
            });
            addMessage(`📦 模型加载完成：${gltf.animations.length} 个动画`, false, true);
            addMessage(`📦 动画名称：${Object.keys(loadedAnimations).join(', ')}`, false, true);
        }

        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3()).length();
        const center = box.getCenter(new THREE.Vector3());
        model.position.sub(center);
        camera.position.z = size * 1.2;
        controls.target.copy(center);

        isModelLoaded = true;
        DEBUG_INFO.modelLoaded = true;
        addMessage('✅ 3D 模型加载完成！', false);
    },
    (xhr) => console.log(`模型加载进度：${Math.round((xhr.loaded / xhr.total) * 100)}%`),
    (error) => {
        console.error('模型加载失败:', error);
        alert(`加载失败：${error.message}\n请检查 ll.glb 文件路径！`);
    }
);

//------------------------------------------------------
// 动画循环
//------------------------------------------------------
function animate() {
    requestAnimationFrame(animate);
    if (mixer) mixer.update(clock.getDelta());
    controls.update();
    renderer.render(scene, camera);
}
animate();

//------------------------------------------------------
// 窗口自适应
//------------------------------------------------------
window.onresize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
};

//------------------------------------------------------
// 对话框拖动
//------------------------------------------------------
const chatPanel = document.getElementById('chat-panel'), chatHeader = document.getElementById('chat-header');
let isDragging = false, offsetX, offsetY;

chatHeader.addEventListener('mousedown', (e) => {
    isDragging = true;
    offsetX = e.clientX - chatPanel.offsetLeft;
    offsetY = e.clientY - chatPanel.offsetTop;
});

document.addEventListener('mousemove', (e) => {
    if (isDragging) {
        chatPanel.style.left = (e.clientX - offsetX) + 'px';
        chatPanel.style.top = (e.clientY - offsetY) + 'px';
        chatPanel.style.right = 'auto';
    }
});

document.addEventListener('mouseup', () => { isDragging = false; });

//------------------------------------------------------
// 加载 API 配置（支持 cc.txt 独立 prompt）
//------------------------------------------------------
let config = {};

async function loadConfig() {
    try {
        const configRes = await fetch('cc/cc.json');
        config = await configRes.json();

        try {
            const promptRes = await fetch('cc/cc.txt');
            if (promptRes.ok) {
                config.systemPrompt = await promptRes.text();
                console.log('✅ cc.txt 加载成功');
                addMessage('✅ Prompt 配置文件加载成功', false, true);
            }
        } catch (e) {
            console.log('⚠️ 使用 cc.json 中的 systemPrompt');
        }

        if (Array.isArray(config.systemPrompt)) {
            config.systemPrompt = config.systemPrompt.join('\n');
        }

        console.log('✅ API 配置加载成功');
    } catch (err) {
        console.error('配置加载失败:', err);
        addMessage('⚠️ 配置文件加载失败！', false);
    }
}
loadConfig();

//------------------------------------------------------
// 发送消息（核心逻辑）
//------------------------------------------------------
async function sendMessage() {
    const text = chatInput.value.trim();
    if (!text) return;

    if (text === '/debug') {
        showDebugInfo();
        chatInput.value = '';
        return;
    }

    addMessage(text, true);
    chatInput.value = '';

    const loadingDiv = document.createElement('div');
    loadingDiv.className = 'message bot';
    loadingDiv.textContent = '思考中...';
    loadingDiv.id = 'loading-msg';
    chatMessages.appendChild(loadingDiv);

    try {
        if (!config.apiUrl || !config.apiKey) {
            throw new Error('配置文件未加载完成');
        }

        if (!config.systemPrompt) {
            throw new Error('systemPrompt 未加载，请检查 cc.txt');
        }

        const response = await fetch(config.apiUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${config.apiKey}`
            },
            body: JSON.stringify({
                model: config.model,
                messages: [
                    { role: 'system', content: config.systemPrompt },
                    ...messageHistory,
                    { role: 'user', content: text }
                ]
            })
        });

        if (!response.ok) {
            throw new Error(`请求失败：${response.status}`);
        }

        const data = await response.json();
        document.getElementById('loading-msg')?.remove();
        const rawReply = data.choices?.[0]?.message?.content || '抱歉，无法回复';

        const { cleanReply, commands } = parseAICommands(rawReply);
        addMessage(cleanReply, false);

        if (commands.length > 0) {
            addMessage(`🎬 AI 触发动画：${commands.join(', ')}`, false, true);
            executeCommands(commands).forEach(result => {
                addMessage(`${result.success ? '✅' : '❌'} ${result.command} ${result.success ? '播放成功' : '播放失败'}`, false, true);
            });
        } else {
            addMessage('📝 无动画指令', false, true);
        }

        messageHistory.push(
            { role: 'user', content: text },
            { role: 'assistant', content: cleanReply }
        );
        messageCount += 2;
        addMemoryTip(MAX_MEMORY - messageCount);

        if (messageCount >= MAX_MEMORY) {
            setTimeout(() => { alert('⚠️ 记忆已满，即将刷新...'); location.reload(); }, 1000);
        }
    } catch (error) {
        document.getElementById('loading-msg')?.remove();
        addMessage('⚠️ API 错误：' + error.message, false);
    }
}

//------------------------------------------------------
// 按钮事件绑定
//------------------------------------------------------
document.getElementById('send-btn').addEventListener('click', sendMessage);

chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendMessage();
});

document.getElementById('docBtn').addEventListener('click', () => askLink('Three.js 官方文档'));
document.getElementById('codeBtn').addEventListener('click', () => askLink('示例代码仓库'));
document.getElementById('videoBtn').addEventListener('click', () => askLink('教程视频'));
document.getElementById('modelBtn').addEventListener('click', () => askLink('模型下载'));