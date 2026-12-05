
const sinais = [
    {
        nome: "Olá",
        grupo: "Cumprimentos",
        descricao: "Utilize este sinal para cumprimentar alguém.",
        video: "ola.mp4"
    },
    {
        nome: "Bom dia",
        grupo: "Cumprimentos",
        descricao: "Cumprimente alguém durante o período da manhã.",
        video: "bom-dia.mp4"
    },
    {
        nome: "Por favor",
        grupo: "Cortesia",
        descricao: "Utilize este sinal para fazer um pedido educadamente.",
        video: "por-favor.mp4"
    },
    {
        nome: "Obrigado(a)",
        grupo: "Cortesia",
        descricao: "Demonstre agradecimento por algo recebido.",
        video: "obrigado.mp4"
    },
    {
        nome: "Desculpa",
        grupo: "Cortesia",
        descricao: "Utilize este sinal para pedir desculpas.",
        video: "desculpa.mp4"
    },
    {
        nome: "Tudo bem?",
        grupo: "Conversação",
        descricao: "Pergunte como a outra pessoa está.",
        video: "tudo-bem.mp4"
    }
];

const lista = document.getElementById("listaSinais");

if (lista) {
    sinais.forEach(s => {
        const col = document.createElement("div");

        col.className = "col-md-6 col-lg-4";

        col.innerHTML = `
            <article class="module-card sinal-card">

                <span class="eyebrow">${s.grupo}</span>

                <h3 class="mt-2">${s.nome}</h3>

                <div class="sinal-video-frame">
                    <video
                        class="sinal-video"
                        controls
                        loop
                        muted
                        playsinline
                        preload="metadata"
                        aria-label="Demonstração em Libras: ${s.nome}">

                        <source
                            src="img/comunicacao-essencial/${s.video}"
                            type="video/mp4">

                        Seu navegador não suporta vídeos.
                    </video>
                </div>

                <p class="mt-3 mb-0">
                    ${s.descricao}
                </p>

            </article>
        `;

        lista.appendChild(col);
    });
}
