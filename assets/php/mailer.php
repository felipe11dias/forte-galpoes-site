<?php
// Recebe o formulário de contato (scriptContactUsPHP.js) e envia o e-mail. Responde em JSON.
header('Content-Type: application/json; charset=utf-8');
header('X-Robots-Tag: noindex');

const DESTINO = 'mamaucar@gmail.com';
const REMETENTE = 'site@fortegalpoes.com'; // do próprio domínio, para não cair no filtro de spam
const LIMITE_POR_HORA = 5;

function responder(int $codigo, string $mensagem): void {
    http_response_code($codigo);
    echo json_encode(['ok' => $codigo === 200, 'mensagem' => $mensagem], JSON_UNESCAPED_UNICODE);
    exit;
}

// Uma linha só: impede que alguém injete cabeçalhos no e-mail
function linha(string $campo, int $maximo): string {
    $valor = is_string($_POST[$campo] ?? null) ? $_POST[$campo] : '';
    return substr(trim(preg_replace('/[\x00-\x1F\x7F]+/', ' ', $valor)), 0, $maximo);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    responder(405, 'Use o formulário de contato do site.');
}

// Campo invisível para pessoas: só robôs preenchem
if (linha('website', 200) !== '') {
    responder(200, 'Mensagem enviada.');
}

$nome = linha('nameForm', 120);
$email = linha('emailForm', 200);
$assunto = linha('subject', 200);
$mensagem = is_string($_POST['body'] ?? null) ? substr(trim($_POST['body']), 0, 8000) : '';

if ($nome === '' || $assunto === '' || $mensagem === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    responder(400, 'Confira os campos do formulário.');
}

// Limite simples por visitante
$registro = sys_get_temp_dir() . '/fg_contato_' . hash('sha256', $_SERVER['REMOTE_ADDR'] ?? '');
$envios = is_file($registro) ? array_filter(explode(',', (string) file_get_contents($registro)), fn($t) => (int) $t > time() - 3600) : [];
if (count($envios) >= LIMITE_POR_HORA) {
    responder(429, 'Muitas mensagens em pouco tempo.');
}

$codificar = fn(string $texto): string => '=?UTF-8?B?' . base64_encode($texto) . '?=';
$corpo = "Nome: $nome\nE-mail: $email\nAssunto: $assunto\n\n$mensagem\n\n--\nEnviado pelo formulário de fortegalpoes.com. Responda este e-mail para falar com a pessoa.";
$cabecalhos = [
    'From' => $codificar('Site Forte Galpões') . ' <' . REMETENTE . '>',
    'Reply-To' => $email,
    'MIME-Version' => '1.0',
    'Content-Type' => 'text/plain; charset=UTF-8',
    'Content-Transfer-Encoding' => 'base64',
];

// Assunto curto o bastante para caber em uma única palavra codificada
$titulo = $codificar('Site: ' . (function_exists('mb_strcut') ? mb_strcut($assunto, 0, 38, 'UTF-8') : 'nova mensagem'));

if (!mail(DESTINO, $titulo, chunk_split(base64_encode($corpo)), $cabecalhos, '-f' . REMETENTE)) {
    responder(500, 'O servidor não conseguiu enviar.');
}

$envios[] = time();
@file_put_contents($registro, implode(',', $envios), LOCK_EX);
responder(200, 'Mensagem enviada.');
