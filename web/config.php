<?php
// Configuración de la tienda TecnoNorte (Grupo 14).
// Las credenciales NO están en el código: se leen de /etc/tienda/app.ini (fuera del webroot, permisos 640).
// Mitiga F-01, F-06, F-07, F-08 y F-11 del análisis de falencias.

$CFG_FILE = '/etc/tienda/app.ini';
$cfg = is_readable($CFG_FILE) ? parse_ini_file($CFG_FILE, true, INI_SCANNER_RAW) : false;
if ($cfg === false) {
    error_log('tienda: no se pudo leer ' . $CFG_FILE);
    http_response_code(500);
    exit('Servicio no disponible.');
}

// Cookies de sesión seguras (HTTPS, no accesibles desde JavaScript, SameSite).
ini_set('session.use_strict_mode', '1');
ini_set('session.cookie_secure', '1');
ini_set('session.cookie_httponly', '1');
ini_set('session.cookie_samesite', 'Strict');

mysqli_report(MYSQLI_REPORT_OFF);
$db = @new mysqli($cfg['db']['host'], $cfg['db']['user'], $cfg['db']['pass'], $cfg['db']['name']);
if ($db->connect_error) {
    // Detalle solo al log; el usuario ve un mensaje genérico (F-07).
    error_log('tienda: error de conexión a la BD: ' . $db->connect_error);
    http_response_code(503);
    exit('Servicio no disponible.');
}
$db->set_charset('utf8mb4');

session_start();
if (!isset($_SESSION['carrito'])) { $_SESSION['carrito'] = []; }

function clp($n) { return '$' . number_format($n, 0, ',', '.'); }
function h($s) { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }

// ---- CSRF (F-09) ----
function csrf_token() {
    if (empty($_SESSION['csrf'])) { $_SESSION['csrf'] = bin2hex(random_bytes(32)); }
    return $_SESSION['csrf'];
}
function csrf_field() {
    return '<input type="hidden" name="csrf" value="' . h(csrf_token()) . '">';
}
function csrf_check() {
    $ok = isset($_POST['csrf']) && isset($_SESSION['csrf']) && hash_equals($_SESSION['csrf'], $_POST['csrf']);
    if (!$ok) { http_response_code(403); exit('Solicitud no válida.'); }
}

// ---- Cifrado de datos personales en reposo (F-11) ----
function cifrar($texto) {
    global $cfg;
    if ($texto === null || $texto === '') { return $texto; }
    $key = base64_decode($cfg['crypto']['key']);
    $iv = random_bytes(12);
    $tag = '';
    $ct = openssl_encrypt($texto, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag);
    return base64_encode($iv . $tag . $ct);
}
function descifrar($dato) {
    global $cfg;
    if ($dato === null || $dato === '') { return $dato; }
    $raw = base64_decode($dato, true);
    if ($raw === false || strlen($raw) < 29) { return '[no legible]'; }
    $key = base64_decode($cfg['crypto']['key']);
    $pt = openssl_decrypt(substr($raw, 28), 'aes-256-gcm', $key, OPENSSL_RAW_DATA, substr($raw, 0, 12), substr($raw, 12, 16));
    return $pt === false ? '[no legible]' : $pt;
}

// ---- Validaciones ----
function rut_valido($rut) {
    if (!preg_match('/^(\d{1,8})-([\dkK])$/', str_replace('.', '', trim($rut)), $m)) { return false; }
    $sum = 0; $mul = 2;
    for ($i = strlen($m[1]) - 1; $i >= 0; $i--) {
        $sum += (int)$m[1][$i] * $mul;
        $mul = $mul === 7 ? 2 : $mul + 1;
    }
    $dv = 11 - ($sum % 11);
    $esperado = $dv === 11 ? '0' : ($dv === 10 ? 'K' : (string)$dv);
    return strtoupper($m[2]) === $esperado;
}
