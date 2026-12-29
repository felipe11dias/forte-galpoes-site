// Formulário de contato: monta um e-mail no aplicativo do visitante (mailto).
// O envio pelo servidor (mailer.php) está desativado. Para reativá-lo, envie os
// campos nameForm, emailForm, phoneForm, subjectForm e messageForm via POST.
document.addEventListener("DOMContentLoaded", () => {
	const form = document.getElementById('myForm');
	if (!form) return;

	form.addEventListener('submit', (e) => {
		e.preventDefault();

		if (!form.checkValidity()) {
			form.classList.add('was-validated');
			form.querySelector(':invalid').focus();
			return;
		}

		const name = form.elements['nameForm'].value;
		const email = form.elements['emailForm'].value;
		const subject = form.elements['subject'].value;
		const message = form.elements['body'].value;
		const body = `Nome: ${name}\r\nE-mail: ${email}\r\n\r\n${message}`;

		window.location.href = `mailto:mamaucar@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

		// O navegador não informa se o e-mail foi de fato enviado
		document.getElementById('yourMessageIsSent').textContent =
			'Abrimos seu aplicativo de e-mail com a mensagem pronta. Falta só enviar por lá. Se nada abriu, fale pelo WhatsApp.';
	});
});
