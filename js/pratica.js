const alfabeto = "ABCDEFGHIJKLMNOPQRSTUVWYZ".split("");
const letrasComMovimento = ["H", "J", "K", "Y", "Z","X","Ç"];

let perguntaAtual = 0;
let pontuacao = 0;
let letrasSorteadas = [];
let respostaCorreta = "";
let respondeu = false;

const imagemSinal = document.getElementById("imagemSinal");
const imagemErro = document.getElementById("imagemErro");
const opcoes = document.getElementById("opcoes");
const pergunta = document.querySelector(".quiz-question");
const feedback = document.getElementById("feedback");
const proxima = document.getElementById("proxima");
const quizCount = document.getElementById("quizCount");
const quizProgress = document.getElementById("quizProgress");
const pontuacaoElemento = document.getElementById("pontuacao");

// Criação do vídeo demonstrativo
const videoSinal = document.createElement("video");

videoSinal.id = "videoSinal";
videoSinal.className = "quiz-sign-image";
videoSinal.autoplay = true;
videoSinal.loop = true;
videoSinal.muted = true;
videoSinal.defaultMuted = true;
videoSinal.volume = 0;
videoSinal.playsInline = true;
videoSinal.controls = true;
videoSinal.hidden = true;

videoSinal.setAttribute(
    "aria-label",
    "Demonstração do sinal em Libras"
);

imagemSinal.insertAdjacentElement("afterend", videoSinal);

// Mantém os vídeos sem áudio
videoSinal.addEventListener("volumechange", () => {
    if (!videoSinal.muted) {
        videoSinal.muted = true;
    }

    if (videoSinal.volume !== 0) {
        videoSinal.volume = 0;
    }
});

// Embaralha uma lista
function embaralhar(lista) {
    const resultado = [...lista];

    for (let i = resultado.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));

        [resultado[i], resultado[j]] =
            [resultado[j], resultado[i]];
    }

    return resultado;
}

// Interrompe e esconde a mídia anterior
function limparMidia() {
    imagemSinal.hidden = true;
    imagemSinal.onerror = null;
    imagemSinal.removeAttribute("src");

    videoSinal.onerror = null;
    videoSinal.pause();
    videoSinal.hidden = true;
    videoSinal.removeAttribute("src");
    videoSinal.load();

    imagemErro.hidden = true;
}

// Exibe imagem ou vídeo
function mostrarSinal(letra) {
    limparMidia();

    if (letrasComMovimento.includes(letra)) {

        videoSinal.hidden = false;
        videoSinal.muted = true;

        videoSinal.onerror = () => {
            videoSinal.hidden = true;
            imagemErro.hidden = false;
            imagemErro.textContent =
                "Vídeo não encontrado. Verifique a pasta do alfabeto.";
        };

        videoSinal.src = `img/alfabeto/${letra}.mp4`;

        videoSinal.play().catch(() => {
            // O usuário poderá iniciar pelo botão de play.
        });

    } else {

        imagemSinal.hidden = false;

        imagemSinal.onerror = () => {
            imagemSinal.hidden = true;
            imagemErro.hidden = false;
            imagemErro.textContent =
                "Imagem não encontrada. Verifique a pasta do alfabeto.";
        };

        imagemSinal.src = `img/alfabeto/${letra}.png`;
    }
}

// Inicia uma nova pergunta
function novaPergunta() {
    if (perguntaAtual >= alfabeto.length) {
        finalizarQuiz();
        return;
    }

    respondeu = false;

    feedback.textContent = "";
    feedback.className = "quiz-feedback";

    proxima.disabled = true;
    proxima.textContent = "Próxima pergunta";

    opcoes.innerHTML = "";

    pergunta.textContent = "Que letra é essa?";

    quizCount.textContent =
        `Pergunta ${perguntaAtual + 1} de ${alfabeto.length}`;

    quizProgress.style.width =
        `${(perguntaAtual / alfabeto.length) * 100}%`;

    // Sorteia uma letra que ainda não apareceu
    const letrasDisponiveis = alfabeto.filter(
        letra => !letrasSorteadas.includes(letra)
    );

    respostaCorreta = embaralhar(letrasDisponiveis)[0];

    letrasSorteadas.push(respostaCorreta);

    // Exibe a imagem ou o vídeo
    mostrarSinal(respostaCorreta);

    // Cria três alternativas incorretas
    const alternativasErradas = embaralhar(
        alfabeto.filter(letra => letra !== respostaCorreta)
    ).slice(0, 3);

    // Junta a resposta correta com as alternativas
    const alternativas = embaralhar([
        respostaCorreta,
        ...alternativasErradas
    ]);

    // Cria os botões
    alternativas.forEach(letra => {
        const botao = document.createElement("button");

        botao.type = "button";
        botao.className = "quiz-option";
        botao.textContent = letra;

        botao.addEventListener("click", () => {
            verificarResposta(letra, botao);
        });

        opcoes.appendChild(botao);
    });
}

// Verifica a resposta escolhida
function verificarResposta(letra, botaoSelecionado) {
    if (respondeu) return;

    respondeu = true;

    const botoes = document.querySelectorAll(".quiz-option");

    botoes.forEach(botao => {
        botao.disabled = true;

        if (botao.textContent === respostaCorreta) {
            botao.classList.add("correct");
        }
    });

    if (letra === respostaCorreta) {

        pontuacao++;

        feedback.textContent =
            "Muito bem! Você acertou! 💜";

        feedback.classList.add("correct-feedback");

    } else {

        botaoSelecionado.classList.add("incorrect");

        feedback.textContent =
            `Não foi dessa vez! A resposta correta era ${respostaCorreta}.`;

        feedback.classList.add("incorrect-feedback");
    }

    pontuacaoElemento.textContent = pontuacao;

    proxima.disabled = false;

    if (perguntaAtual === alfabeto.length - 1) {
        proxima.textContent = "Ver resultado";
    }
}

// Avança para a próxima pergunta
// ou reinicia o desafio
proxima.addEventListener("click", () => {

    if (perguntaAtual >= alfabeto.length) {
        perguntaAtual = 0;
        pontuacao = 0;
        letrasSorteadas = [];

        pontuacaoElemento.textContent = "0";

        novaPergunta();
        return;
    }

    if (!respondeu) return;

    perguntaAtual++;

    novaPergunta();
});

// Resultado final
function finalizarQuiz() {
    quizCount.textContent = "Desafio concluído!";

    pergunta.textContent =
        "Parabéns por praticar Libras! 🎉";

    limparMidia();

    opcoes.innerHTML = "";

    feedback.textContent =
        `Você acertou ${pontuacao} de ${alfabeto.length} questões!`;

    feedback.className =
        "quiz-feedback correct-feedback";

    quizProgress.style.width = "100%";

    proxima.textContent = "Jogar novamente";
    proxima.disabled = false;
}

// Começa o desafio
novaPergunta();