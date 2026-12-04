<?php require_once 'config.php';
// Cierre de sesión: solo por POST con token CSRF.
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_check();
    $_SESSION = [];
    session_destroy();
    header('Location: index.php'); exit;
}
header('Location: admin.php'); exit;
