<?php require_once 'config.php';
// Login del panel de administración. El hash de la contraseña está en /etc/tienda/app.ini.
$error = null;
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_check();
    $usuario = trim($_POST['usuario'] ?? '');
    $clave = $_POST['clave'] ?? '';
    if (hash_equals($cfg['admin']['usuario'], $usuario) && password_verify($clave, $cfg['admin']['hash'])) {
        session_regenerate_id(true);
        $_SESSION['admin'] = true;
        header('Location: admin.php'); exit;
    }
    sleep(1); // frena fuerza bruta
    error_log('tienda: intento de login admin fallido desde ' . ($_SERVER['REMOTE_ADDR'] ?? '?'));
    $error = 'Credenciales inválidas.';
}
include 'header.php'; ?>
<h2>Acceso administración</h2>
<?php if ($error): ?><p style="color:#c8102e"><?= h($error) ?></p><?php endif; ?>
<form method="post" class="card" style="max-width:360px">
  <?= csrf_field() ?>
  Usuario<input name="usuario" required autocomplete="username">
  Contraseña<input name="clave" type="password" required autocomplete="current-password">
  <button>Ingresar</button>
</form>
<?php include 'footer.php'; ?>
