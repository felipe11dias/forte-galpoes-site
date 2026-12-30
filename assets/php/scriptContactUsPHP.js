// Formulário de contato: envia por mailer.php, com animação. Se o servidor falhar,
// oferece o aplicativo de e-mail e o WhatsApp com a mensagem já escrita.
document.addEventListener('DOMContentLoaded', () => {
	const form = document.getElementById('myForm');
	if (!form) return;

	const SERVIDOR = './assets/php/mailer.php';
	const caixa = document.getElementById('caixaFormulario');
	const aviso = document.getElementById('yourMessageIsSent');
	const espera = ms => new Promise(r => setTimeout(r, ms));
	const enviar = dados => fetch(SERVIDOR, { method: 'POST', body: dados, signal: AbortSignal.timeout(20000) });

	// A hospedagem responde 409 ao primeiro acesso a um PHP e pede que o navegador abra a
	// página para confirmar que é um visitante. O 409 vem antes do PHP: nada foi enviado ainda.
	async function confirmarVisita() {
		const quadro = document.createElement('iframe');
		quadro.hidden = true;
		quadro.src = SERVIDOR;
		document.body.append(quadro);
		for (let i = 0; i < 8; i++) {
			await espera(700);
			if ((await fetch(SERVIDOR)).status !== 409) break;
		}
		quadro.remove();
	}

	function mostrarAviso(titulo, texto, ...acoes) {
		const h = document.createElement('p');
		h.className = 'h4 fw-bold';
		h.textContent = titulo;
		const p = document.createElement('p');
		p.textContent = texto;
		aviso.replaceChildren(h, p, ...acoes);
	}

	function acao(tag, classe, texto, extra) {
		const no = document.createElement(tag);
		no.className = `btn ${classe} me-2 mb-2`;
		no.textContent = texto;
		return Object.assign(no, extra);
	}

	function falhar(dados) {
		const texto = `Nome: ${dados.get('nameForm')}\r\nE-mail: ${dados.get('emailForm')}\r\n\r\n${dados.get('body')}`;
		caixa.classList.remove('enviando');
		caixa.classList.add('falhou');
		mostrarAviso('Não conseguimos enviar', 'Sua mensagem continua no formulário. Tente de novo ou envie por outro caminho:',
			acao('a', 'btn-whatsapp', 'WhatsApp', {
				href: `https://wa.me/5585988197244?text=${encodeURIComponent(`Olá! Tentei enviar esta mensagem pelo formulário do site da Forte Galpões.\n\nAssunto: ${dados.get('subject')}\n${texto}`)}`, target: '_blank', rel: 'noopener'
			}),
			acao('a', 'btn-outline-dark', 'Aplicativo de e-mail', {
				href: `mailto:mamaucar@gmail.com?subject=${encodeURIComponent(dados.get('subject'))}&body=${encodeURIComponent(texto)}`
			}));
	}

	form.addEventListener('submit', async e => {
		e.preventDefault();
		if (caixa.classList.contains('enviando')) return;
		if (!form.checkValidity()) {
			form.classList.add('was-validated');
			form.querySelector(':invalid').focus();
			return;
		}

		const dados = new FormData(form);
		caixa.classList.remove('falhou');
		caixa.classList.add('enviando');
		mostrarAviso('Enviando sua mensagem', 'Só um instante.');
		const animacao = espera(1500);

		try {
			let resposta = await enviar(dados);
			if (resposta.status === 409) {
				await confirmarVisita();
				resposta = await enviar(dados);
			}
			const { ok } = await resposta.json();
			if (!resposta.ok || !ok) throw new Error(`Envio: ${resposta.status}`);
		} catch (erro) {
			console.error(erro);
			await animacao;
			falhar(dados);
			return;
		}

		await animacao;
		mostrarAviso('Mensagem enviada', `Mauricio vai responder para ${dados.get('emailForm')}.`,
			acao('button', 'btn-outline-dark', 'Escrever outra mensagem', {
				type: 'button',
				onclick: () => {
					caixa.classList.remove('enviado');
					form.elements['nameForm'].focus();
				}
			}));
		caixa.classList.replace('enviando', 'enviado');
		form.reset();
		form.classList.remove('was-validated');
		aviso.focus({ preventScroll: true });
	});
});
