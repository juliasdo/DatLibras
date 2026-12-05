// ==========================================
// DATLIBRAS - ALFABETO E DATILOLOGIA
// ==========================================

const letras = "ABCDEFGHIJKLMNOPQRSTUVWXYZÇ".split("");

const letrasTreinadas = [
    "A", "B", "C", "D", "E", "F", "G", "I",
    "L", "M", "N", "O", "P", "Q", "R", "S",
    "T", "U", "V", "W"
];

const letrasComMovimento = [
    "H", "J", "K", "X", "Y", "Z", "Ç"
];

// Elementos da página
const grade = document.getElementById("alfabeto");
const letraAtual = document.getElementById("letraAtual");
const imagem = document.getElementById("imagemReferencia");

const videoReferencia = document.createElement("video");
videoReferencia.id = imagem.id;
videoReferencia.className = imagem.className;
videoReferencia.style.cssText = imagem.style.cssText;
videoReferencia.style.maxWidth = "100%";
videoReferencia.style.objectFit = "contain";
videoReferencia.autoplay = true;
videoReferencia.loop = true;
videoReferencia.muted = true;
videoReferencia.defaultMuted = true;
videoReferencia.playsInline = true;
videoReferencia.controls = true;
// Manter os vídeos de referência sem áudio
videoReferencia.muted = true;
videoReferencia.defaultMuted = true;
videoReferencia.volume = 0;

videoReferencia.addEventListener("volumechange", () => {
    if (!videoReferencia.muted) {
        videoReferencia.muted = true;
    }

    if (videoReferencia.volume !== 0) {
        videoReferencia.volume = 0;
    }
});

const video = document.getElementById("video");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const statusCamera = document.getElementById("statusCamera");
const btnIniciar = document.getElementById("btnIniciarCamera");
const btnParar = document.getElementById("btnPararCamera");
const btnCapturar = document.getElementById("btnCapturar");
const btnExportar = document.getElementById("btnExportar");
const selectLetra = document.getElementById("letraSelecionada");
const mensagem = document.getElementById("mensagemColeta");
const placeholder = document.getElementById("cameraPlaceholder");

// Estado do aplicativo
let letraSelecionada = "A";
let camera = null;
let hands = null;
let ultimaCaptura = null;
let modeloIA = null;
let modeloMovimentos = null;
let tentativaMovimento = null;
let audioMovimento = null;
let ultimoAvisoMao = "";
let inicioMaoInvalida = null;

function prepararAudioMovimento() {
    try {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        if (!audioMovimento) audioMovimento = new Audio();
        if (audioMovimento.state === "suspended") {
            audioMovimento.resume().catch(() => {});
        }
    } catch (erro) { console.warn("Audio indisponivel", erro); }
}

function sinalMovimento() {
    try {
        if (!audioMovimento || audioMovimento.state !== "running") {
            falarIA("Agora!");
            return;
        }
        const oscilador = audioMovimento.createOscillator();
        const volume = audioMovimento.createGain();
        const agora = audioMovimento.currentTime;
        oscilador.frequency.value = 880;
        volume.gain.setValueAtTime(0.15, agora);
        volume.gain.exponentialRampToValueAtTime(0.001, agora + 0.18);
        oscilador.connect(volume);
        volume.connect(audioMovimento.destination);
        oscilador.start(agora);
        oscilador.stop(agora + 0.18);
    } catch (erro) { falarIA("Agora!"); }
}
let tentativaIA = null;
const amostras = [];

// ==========================================
// 1. SELEÇÃO DAS LETRAS
// ==========================================

function reiniciarTentativa() {
    tentativaIA = null;
    if (tentativaMovimento?.fase === "preparar" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
    }
    tentativaMovimento = null;
}

function selecionarLetra(letra) {
    letraSelecionada = letra;
    letraAtual.textContent = letra;
    reiniciarTentativa();

    if (letrasComMovimento.includes(letra)) {

        if (imagem.isConnected) {
            imagem.replaceWith(videoReferencia);
        }

        videoReferencia.style.display = "block";

        videoReferencia.setAttribute(
            "aria-label",
            `Demonstração da letra ${letra} em Libras`
        );

        videoReferencia.src =
            `img/alfabeto/${letra}.mp4`;

        videoReferencia.play().catch(() => {
            // Caso a reprodução automática seja bloqueada,
            // o usuário poderá utilizar o botão de play.
        });

    } else {

        videoReferencia.pause();

        if (videoReferencia.hasAttribute("src")) {
            videoReferencia.removeAttribute("src");
            videoReferencia.load();
        }

        if (videoReferencia.isConnected) {
            videoReferencia.replaceWith(imagem);
        }

        imagem.onerror = () => {
            imagem.style.display = "none";
        };

        imagem.style.display = "block";
        imagem.src = `img/alfabeto/${letra}.png`;
        imagem.alt = `Referência da letra ${letra}`;
    }

    document.querySelectorAll(".letter-btn").forEach(botao => {
        botao.classList.toggle(
            "active",
            botao.textContent === letra
        );
    });

    if (
        selectLetra &&
        Array.from(selectLetra.options).some(
            opcao => opcao.value === letra
        )
    ) {
        selectLetra.value = letra;
    }
}

letras.forEach(letra => {
    const botao = document.createElement("button");

    botao.type = "button";
    botao.className = "letter-btn";
    botao.textContent = letra;

    botao.addEventListener("click", () => selecionarLetra(letra));

    grade.appendChild(botao);
});

selectLetra?.addEventListener("change", () => {
    selecionarLetra(selectLetra.value);
});

// ==========================================
// 2. CARREGAMENTO DO MODELO TREINADO
// ==========================================

fetch("data/modelo_letras.json")
    .then(resposta => {
        if (!resposta.ok) {
            throw new Error("Modelo não encontrado.");
        }

        return resposta.json();
    })
    .then(dados => {
        modeloIA = dados;
        console.log("Modelo DatLibras carregado!");
    })
    .catch(erro => console.error("Erro ao carregar modelo:", erro));

// ==========================================
// 3. NORMALIZAÇÃO E RECONHECIMENTO KNN
// ==========================================

function normalizarIA(mao) {
    const pontos = mao.map(p => [1 - p.x, p.y, p.z]);
    const origem = pontos[0];

    const relativos = pontos.map(p =>
        p.map((valor, i) => valor - origem[i])
    );

    const escala = Math.max(
        ...relativos.map(p => Math.hypot(...p))
    );

    if (escala === 0) return null;

    return relativos.flat().map(v => v / escala);
}

function reconhecerIA(mao) {
    if (!modeloIA || mao.length !== 21) return null;

    const entrada = normalizarIA(mao);

    if (!entrada) return null;

    const vizinhos = modeloIA.amostras.map((amostra, i) => ({
        letra: modeloIA.rotulos[i],
        distancia: Math.hypot(
            ...amostra.map((v, j) => v - entrada[j])
        )
    }));

    vizinhos.sort((a, b) => a.distancia - b.distancia);

    const votos = {};

    vizinhos.slice(0, modeloIA.k).forEach(v => {
        votos[v.letra] = (votos[v.letra] || 0) + 1;
    });

    const ranking = Object.entries(votos)
        .sort((a, b) => b[1] - a[1]);

    return ranking[0]?.[0] ?? null;
}


// Modelo dinâmico independente do modelo estático.
fetch("data/modelo_movimentos.json")
    .then(r => { if (!r.ok) throw new Error("Modelo dinâmico não encontrado"); return r.json(); })
    .then(m => {
        if (m.normalizacao !== "pulso_inicial_aspecto_trajetoria_xy_v1" ||
            m.quadros !== 32 || m.atributos_por_quadro !== 65 ||
            !Number.isInteger(m.k) || m.k < 1 || !Array.isArray(m.amostras) ||
            !Array.isArray(m.rotulos) || m.amostras.length !== m.rotulos.length ||
            m.amostras.length < m.k || !m.amostras.every(a => a.length === 2080 && a.every(Number.isFinite))) {
            throw new Error("Formato do modelo dinâmico incompatível");
        }
        modeloMovimentos = m;
        console.log("Modelo de movimentos carregado!");
    })
    .catch(e => console.error("Erro no modelo dinâmico:", e));

// Mesma transformação do treinar_movimentos.py.
function normalizarMovimento(quadros, largura, altura, lado) {
    if (quadros.length < 10 || !["Right", "Left"].includes(lado)) return null;
    const pontos = quadros.map(q => q[1].map(p => [lado === "Left" ? 1-p[0] : p[0], p[1]*altura/largura, p[2]]));
    const pulsos = pontos.map(p => p[0]);
    const relativos = pontos.map((p,i) => p.map(v => v.map((x,j) => x-pulsos[i][j])));
    const tamanhos = relativos.map(p => Math.max(...p.map(v => Math.hypot(...v)))).sort((a,b)=>a-b);
    const n = tamanhos.length;
    const escala = (tamanhos[Math.floor((n-1)/2)] + tamanhos[Math.floor(n/2)])/2;
    if (!Number.isFinite(escala) || escala <= 1e-8) return null;
    const dados = relativos.map((p,i) => [...p.flat().map(v=>v/escala), 2*(pulsos[i][0]-pulsos[0][0])/escala, 2*(pulsos[i][1]-pulsos[0][1])/escala]);
    const inicio = quadros[0][0], fim = quadros[n-1][0];
    if (fim <= inicio) return null;
    const vetor = [];
    let j=0;
    for(let i=0;i<32;i++) {
        const t=inicio+(fim-inicio)*i/31;
        while(j<n-2 && quadros[j+1][0]<t) j++;
        const f=(t-quadros[j][0])/(quadros[j+1][0]-quadros[j][0]);
        for(let a=0;a<65;a++) vetor.push(dados[j][a]+f*(dados[j+1][a]-dados[j][a]));
    }
    return vetor.every(Number.isFinite) ? vetor : null;
}

function distanciaMovimento(a,b) {
    let soma=0;
    for(let i=0;i<a.length;i++) soma+=(a[i]-b[i])**2;
    return Math.sqrt(soma);
}


function reconhecerMovimento(entrada) {
    const m = modeloMovimentos;

    if (!m || !entrada) return null;

    const limite = m.limite_distancia;

    if (!Number.isFinite(limite) || limite < 0) {
        console.error("Limite de distancia invalido");
        return null;
    }

    const vizinhos = m.amostras.map((a, i) => ({
        letra: m.rotulos[i],
        distancia: distanciaMovimento(a, entrada)
    })).sort((a, b) => a.distancia - b.distancia);

    const proximos = vizinhos.slice(0, m.k);
    const votos = new Map();

    for (const v of proximos) {
        votos.set(v.letra, (votos.get(v.letra) || 0) + 1);
    }

    const [letra, total] = [...votos]
        .sort((a, b) => b[1] - a[1])[0];

    const distancia = proximos.reduce(
        (soma, v) => soma + v.distancia, 0
    ) / proximos.length;

    const aceito =
        total > m.k / 2 &&
        Number.isFinite(distancia) &&
        distancia <= limite;

    console.log("[DatLibras] Diagnostico KNN", {
        alvo: letraSelecionada,
        estimada: letra,
        votos: total,
        distancia: distancia,
        limite: limite,
        aceito: aceito
    });

    return aceito ? letra : null;
}


function corrigirMovimento(mao, lado, largura, altura) {
    if(!modeloMovimentos) { statusCamera.textContent="Modelo de movimentos indisponível"; return; }
    if(!["Right","Left"].includes(lado)) { tentativaMovimento=null; statusCamera.textContent="Posicione a mão na câmera"; return; }
    const agora=performance.now();
    if(!tentativaMovimento || tentativaMovimento.lado!==lado || agora-tentativaMovimento.ultimo>400 || tentativaMovimento.largura!==largura || tentativaMovimento.altura!==altura) {
        tentativaMovimento={inicio:agora,ultimo:agora,lado,largura,altura,quadros:[],alvo:letraSelecionada,fase:"preparar"};
    }
    const t=tentativaMovimento;
    t.ultimo=agora;
    if(t.fase==="resultado") { statusCamera.textContent=t.mensagem+" Retire a mão para repetir."; return; }
    if(t.fase==="preparar") {
        const falta=3000-(agora-t.inicio);
        if(falta>0) {
            const segundos = Math.ceil(falta/1000);
            statusCamera.textContent=`Prepare a mão: ${segundos}`;
            if (t.ultimoAviso !== segundos) {
                t.ultimoAviso = segundos;
                falarIA(({3:"Três", 2:"Dois", 1:"Um"})[segundos]);
            }
            return;
        }
        t.fase="gravar"; t.inicio=agora;
        if ("speechSynthesis" in window) window.speechSynthesis.cancel();
        sinalMovimento();
    }
    // O coletor Python espelha a imagem. MediaPipe Hands recebe vídeo não espelhado;
    // sua classificação de lado presume entrada espelhada, então o lado é invertido no onResults.
    if(!t.quadros.length || agora-t.inicio-t.quadros.at(-1)[0]>=40) {
        t.quadros.push([agora-t.inicio,mao.map(p=>[1-p.x,p.y,p.z])]);
    }
    statusCamera.textContent=`Faça o movimento agora! ${Math.max(0,2-(agora-t.inicio)/1000).toFixed(1)} s`;
    if(agora-t.inicio<2000) return;
    t.fase="resultado";
    const entrada=normalizarMovimento(t.quadros,largura,altura,lado);
    console.log("[DatLibras] Captura", JSON.stringify({
        alvo: t.alvo, lado, largura, altura, quadros: t.quadros.length,
        duracaoMs: t.quadros.at(-1)?.[0], normalizacaoValida: !!entrada
    }));
    // Diagnostico A/B: mesma captura, orientacoes opostas.
    console.log("[DatLibras] A - orientacao atual", lado);
    if (entrada) reconhecerMovimento(entrada);
    const ladoAlternativo = lado === "Left" ? "Right" : "Left";
    const alternativa = normalizarMovimento(t.quadros, largura, altura, ladoAlternativo);
    console.log("[DatLibras] B - orientacao alternativa", ladoAlternativo);
    const letra = alternativa ? reconhecerMovimento(alternativa) : null;
    // B vale para feedback e pontuacao nesta versao experimental local.
    if(letra===t.alvo) {
        t.mensagem="Correto! Registrando progresso...";
        falarIA("Muito bem! Você acertou!");
        registrarAcerto(letra).then(r=>{t.mensagem=r; if(tentativaMovimento===t && camera) statusCamera.textContent=r+" Retire a mão para repetir.";});
    } else {
        t.mensagem=letra ? "Tente novamente! Letra estimada: "+letra : "Movimento não reconhecido. Tente novamente!";
        falarIA("Tente novamente.");
    }
    statusCamera.textContent=t.mensagem+" Retire a mão para repetir.";
}

// ==========================================
// 4. FEEDBACK EM ÁUDIO
// ==========================================

function falarIA(texto) {
    if (!("speechSynthesis" in window)) return;

    window.speechSynthesis.cancel();

    const voz = new SpeechSynthesisUtterance(texto);

    voz.lang = "pt-BR";
    voz.rate = 1;
    voz.pitch = 1;
    voz.volume = 1;

    window.speechSynthesis.speak(voz);
}

// ==========================================
// 5. REGISTRO DE PONTOS NO SUPABASE
// ==========================================

async function registrarAcerto(letra) {
    try {
        if (typeof supabaseClient === "undefined") {
            return "Correto! Banco de dados indisponível.";
        }

        const { data: sessao, error: erroSessao } =
            await supabaseClient.auth.getSession();

        if (erroSessao) {
            return "Correto! Erro ao verificar sessão.";
        }

        if (!sessao.session) {
            return "Correto! Entre na sua conta para ganhar pontos.";
        }

        const { data, error } = await supabaseClient.rpc(
            "registrar_progresso",
            { p_letra: letra }
        );

        if (error) {
            console.error("Erro ao registrar pontos:", error);
            return "Correto! Não foi possível salvar os pontos.";
        }

        if (data === true) {
            return "Correto! Você ganhou 10 pontos!";
        }

        return "Correto! Letra já concluída, sem novos pontos.";

    } catch (erro) {
        console.error(erro);
        return "Correto! Erro de conexão.";
    }
}

// ==========================================
// 6. CORREÇÃO AUTOMÁTICA
// ==========================================

function corrigirGesto(mao) {
    if (!modeloIA) {
        reiniciarTentativa();
        statusCamera.textContent = "Modelo indisponível";
        return;
    }

    if (!letrasTreinadas.includes(letraSelecionada)) {
        reiniciarTentativa();

        statusCamera.textContent =
            "Esta letra ainda está em desenvolvimento";

        return;
    }

    const letra = reconhecerIA(mao);

    if (!letra) {
        reiniciarTentativa();
        statusCamera.textContent = "Gesto não reconhecido";
        return;
    }

    const agora = performance.now();

    if (
        !tentativaIA ||
        tentativaIA.letra !== letra ||
        tentativaIA.alvo !== letraSelecionada ||
        agora - tentativaIA.ultimoQuadro > 750
    ) {
        tentativaIA = {
            letra: letra,
            alvo: letraSelecionada,
            inicio: agora,
            ultimoQuadro: agora,
            quadros: 0,
            respondido: false,
            mensagem: ""
        };
    }

    tentativaIA.ultimoQuadro = agora;
    tentativaIA.quadros++;

    // Aguarda 1,2 segundo e pelo menos cinco quadros estáveis.
    if (
        agora - tentativaIA.inicio < 1200 ||
        tentativaIA.quadros < 5
    ) {
        statusCamera.textContent =
            "Letra estimada: " + letra;

        return;
    }

    const tentativa = tentativaIA;

    if (!tentativa.respondido) {
        tentativa.respondido = true;

if (letra === "OUTRO") {

    tentativa.mensagem = "Gesto não reconhecido";

    falarIA("Gesto não reconhecido. Tente novamente.");

} else if (letra === "INADEQUADO") {

    tentativa.mensagem =
        "Ops! Faça apenas a letra solicitada.";

    falarIA(
        "Ops! Não faça gestos inadequados. Faça apenas a letra solicitada."
    );

} else if (letra === letraSelecionada) {

            tentativa.mensagem =
                "Correto! Registrando progresso...";

            falarIA("Muito bem! Você acertou!");

            registrarAcerto(letra).then(resultado => {
                tentativa.mensagem = resultado;

                if (tentativaIA === tentativa && camera) {
                    statusCamera.textContent = resultado;
                }
            });

        } else {

            tentativa.mensagem =
                "Tente novamente! Letra estimada: " + letra;

            falarIA("Tente novamente.");
        }
    }

    statusCamera.textContent = tentativa.mensagem;
}

// ==========================================
// 7. DETECÇÃO E DESENHO DA MÃO
// ==========================================

function onResults(results) {
    if (!camera) return;

    const w = video.videoWidth || 640;
    const h = video.videoHeight || 480;

    if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
    }

    ctx.save();

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(results.image, 0, 0, w, h);

    const mao = results.multiHandLandmarks?.[0];

    ultimaCaptura = mao || null;

    if (mao) {
        drawConnectors(ctx, mao, HAND_CONNECTIONS, {
            color: "#B99AEF",
            lineWidth: 4
        });

        drawLandmarks(ctx, mao, {
            color: "#4F20C9",
            lineWidth: 2,
            radius: 4
        });

        if (btnCapturar) btnCapturar.disabled = false;

        statusCamera.textContent = "Mão detectada";

    } else {

        if (btnCapturar) btnCapturar.disabled = true;

        statusCamera.textContent = "Aguardando mão";
    }

    ctx.restore();



const quantidadeMaos = results.multiHandLandmarks?.length || 0;

if (!mao) {
    ultimoAvisoMao = "";
    inicioMaoInvalida = null;
    reiniciarTentativa();
    return;
}

const bruto = results.multiHandedness?.[0]?.label;

const lado = bruto === "Left" ? "Right" :
             bruto === "Right" ? "Left" : null;

let aviso = "";

if (quantidadeMaos > 1) {
    aviso = "Por favor, utilize somente a mão esquerda.";
} else if (lado === "Right") {
    aviso = "Por favor, utilize a mão esquerda para realizar a atividade.";
} else if (lado !== "Left") {
    aviso = "Posicione a mão esquerda na câmera.";
}

if (aviso) {

    ultimaCaptura = null;
    if (btnCapturar) btnCapturar.disabled = true;

    const agora = performance.now();

    if (inicioMaoInvalida === null) {
        inicioMaoInvalida = agora;
    }

    // Tolerância durante uma tentativa dinâmica.
    if (
        quantidadeMaos === 1 &&
        tentativaMovimento &&
        tentativaMovimento.fase !== "resultado" &&
        agora - inicioMaoInvalida < 500
    ) {
        tentativaMovimento.ultimo = agora;
        statusCamera.textContent = "Verificando a mão...";
        return;
    }

    reiniciarTentativa();

    statusCamera.textContent = aviso;

    if (ultimoAvisoMao !== aviso) {
        ultimoAvisoMao = aviso;
        falarIA(aviso);
    }

    return;
}

inicioMaoInvalida = null;
ultimoAvisoMao = "";

if (letrasComMovimento.includes(letraSelecionada)) {
    corrigirMovimento(mao, lado, w, h);
} else {
    corrigirGesto(mao);
}


}

// ==========================================
// 8. CONTROLE DA CÂMERA
// ==========================================

async function iniciar() {
    if (camera) return;
    prepararAudioMovimento();
    ultimoAvisoMao = "";
    inicioMaoInvalida = null;

    if (!navigator.mediaDevices?.getUserMedia) {
        return alert(
            "Seu navegador não permite acesso à câmera. Use localhost ou HTTPS."
        );
    }

    btnIniciar.disabled = true;
    reiniciarTentativa();

    try {
        if (
            typeof Hands === "undefined" ||
            typeof Camera === "undefined"
        ) {
            throw new Error(
                "Não foi possível carregar o MediaPipe. Confira sua conexão com a internet."
            );
        }

        hands = new Hands({
            locateFile: file =>
                `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
        });

        hands.setOptions({
            maxNumHands: 2,
            modelComplexity: 1,
            minDetectionConfidence: 0.7,
            minTrackingConfidence: 0.7
        });

        hands.onResults(onResults);

        camera = new Camera(video, {
            onFrame: async () => {
                if (camera && hands) {
                    await hands.send({ image: video });
                }
            },
            width: 640,
            height: 480
        });

        await camera.start();

        video.style.display = "block";
        placeholder.style.display = "none";
        btnParar.disabled = false;

        statusCamera.textContent = "Câmera ativa";

    } catch (erro) {

        await parar();

        statusCamera.textContent = "Erro na câmera";

        alert(
            "Não foi possível iniciar a câmera: " +
            erro.message
        );
    }
}

async function parar() {
    const cameraAtual = camera;
    const handsAtual = hands;

    camera = null;
    hands = null;

    reiniciarTentativa();

    btnIniciar.disabled = true;
    btnParar.disabled = true;

    if (btnCapturar) btnCapturar.disabled = true;

    if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
    }

    try {
        if (cameraAtual) await cameraAtual.stop();

    } catch (erro) {

        console.error("Erro ao parar câmera:", erro);

    } finally {

        if (video.srcObject) {
            video.srcObject.getTracks().forEach(t => t.stop());
        }

        video.srcObject = null;
    }

    try {
        if (handsAtual) await handsAtual.close();

    } catch (erro) {

        console.error("Erro ao encerrar MediaPipe:", erro);
    }

    video.style.display = "none";
    placeholder.style.display = "block";

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ultimaCaptura = null;

    btnIniciar.disabled = false;

    statusCamera.textContent = "Câmera desligada";
}

btnIniciar.addEventListener("click", iniciar);
btnParar.addEventListener("click", parar);

// ==========================================
// 9. COLETA E EXPORTAÇÃO DE AMOSTRAS
// ==========================================

btnCapturar?.addEventListener("click", () => {

    if (!ultimaCaptura || !selectLetra) return;

    const pontos = ultimaCaptura.map(p => ({
        x: Number(p.x.toFixed(6)),
        y: Number(p.y.toFixed(6)),
        z: Number(p.z.toFixed(6))
    }));

    amostras.push({
        letra: selectLetra.value,
        pontos: pontos,
        dataColeta: new Date().toISOString()
    });

    if (mensagem) {
        mensagem.textContent =
            `${amostras.length} amostra(s) coletada(s). Última letra: ${selectLetra.value}.`;
    }
});

btnExportar?.addEventListener("click", () => {

    if (!amostras.length) {
        return alert(
            "Colete pelo menos uma amostra antes de exportar."
        );
    }

    const blob = new Blob(
        [JSON.stringify({
            projeto: "DatLibras",
            versao: 1,
            amostras: amostras
        }, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");

    a.href = url;
    a.download = "dataset-datLibras.json";
    a.click();

    URL.revokeObjectURL(url);
});

// ==========================================
// 10. INICIALIZAÇÃO
// ==========================================

selecionarLetra("A");

window.addEventListener("beforeunload", () => {
    if (video.srcObject) {
        video.srcObject.getTracks().forEach(t => t.stop());
    }

    if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
    }
});