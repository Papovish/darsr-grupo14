<?php require_once 'config.php';
// F-09, F-10 y F-11 corregidos: CSRF, validación de entradas, control de stock
// dentro de una transacción y datos personales cifrados.
$ok = null; $errores = []; $old = [];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_check();
}
if ($_SERVER['REQUEST_METHOD'] === 'POST' && !empty($_SESSION['carrito'])) {
    $old = [
        'nombre'    => trim($_POST['nombre'] ?? ''),
        'rut'       => trim($_POST['rut'] ?? ''),
        'email'     => trim($_POST['email'] ?? ''),
        'telefono'  => trim($_POST['telefono'] ?? ''),
        'direccion' => trim($_POST['direccion'] ?? ''),
    ];
    if ($old['nombre'] === '' || mb_strlen($old['nombre']) > 100) { $errores[] = 'Nombre inválido.'; }
    if (!rut_valido($old['rut'])) { $errores[] = 'RUT inválido.'; }
    if (!filter_var($old['email'], FILTER_VALIDATE_EMAIL) || mb_strlen($old['email']) > 100) { $errores[] = 'Correo inválido.'; }
    if ($old['telefono'] !== '' && !preg_match('/^\+?[0-9 ]{8,20}$/', $old['telefono'])) { $errores[] = 'Teléfono inválido.'; }
    if ($old['direccion'] === '' || mb_strlen($old['direccion']) > 150) { $errores[] = 'Dirección inválida.'; }

    if (!$errores) {
        $db->begin_transaction();
        try {
            $cifRut = cifrar($old['rut']); $cifTel = cifrar($old['telefono']); $cifDir = cifrar($old['direccion']);
            $st = $db->prepare('INSERT INTO clientes (nombre, rut, email, telefono, direccion) VALUES (?,?,?,?,?)');
            $st->bind_param('sssss', $old['nombre'], $cifRut, $old['email'], $cifTel, $cifDir);
            $st->execute();
            $cid = $db->insert_id;

            $total = 0; $items = [];
            foreach ($_SESSION['carrito'] as $id => $cant) {
                $st = $db->prepare('SELECT precio, stock FROM productos WHERE id = ? FOR UPDATE');
                $st->bind_param('i', $id); $st->execute();
                $r = $st->get_result()->fetch_assoc();
                if (!$r) { continue; }
                if ($r['stock'] < $cant) { throw new RuntimeException('Sin stock suficiente para el producto ' . (int)$id); }
                $items[] = [(int)$id, (int)$cant, (int)$r['precio']];
                $total += $r['precio'] * $cant;
            }
            if (!$items) { throw new RuntimeException('Carrito sin productos válidos'); }

            $st = $db->prepare('INSERT INTO pedidos (cliente_id, total) VALUES (?, ?)');
            $st->bind_param('ii', $cid, $total); $st->execute();
            $pid = $db->insert_id;

            foreach ($items as [$id, $cant, $precio]) {
                $st = $db->prepare('INSERT INTO detalle_pedido (pedido_id, producto_id, cantidad, precio) VALUES (?,?,?,?)');
                $st->bind_param('iiii', $pid, $id, $cant, $precio); $st->execute();
                $st = $db->prepare('UPDATE productos SET stock = stock - ? WHERE id = ?');
                $st->bind_param('ii', $cant, $id); $st->execute();
            }
            $db->commit();
            $_SESSION['carrito'] = []; $ok = $pid; $old = [];
            session_regenerate_id(true);
        } catch (Throwable $e) {
            $db->rollback();
            error_log('tienda checkout: ' . $e->getMessage());
            $errores[] = $e instanceof RuntimeException ? $e->getMessage() : 'No se pudo registrar el pedido. Intente nuevamente.';
        }
    }
}
include 'header.php'; ?>
<h2>Finalizar compra</h2>
<?php if ($ok): ?><p>Pedido N&deg; <?= (int)$ok ?> registrado. Gracias por su compra.</p>
<?php elseif (empty($_SESSION['carrito'])): ?><p>El carrito esta vacio.</p>
<?php else: ?>
  <?php foreach ($errores as $e): ?><p style="color:#c8102e"><?= h($e) ?></p><?php endforeach; ?>
  <form method="post" class="card">
    <?= csrf_field() ?>
    Nombre<input name="nombre" required maxlength="100" value="<?= h($old['nombre'] ?? '') ?>">
    RUT (ej. 12.345.678-5)<input name="rut" required maxlength="12" value="<?= h($old['rut'] ?? '') ?>">
    Correo<input name="email" type="email" required maxlength="100" value="<?= h($old['email'] ?? '') ?>">
    Telefono<input name="telefono" maxlength="20" value="<?= h($old['telefono'] ?? '') ?>">
    Direccion de despacho<input name="direccion" required maxlength="150" value="<?= h($old['direccion'] ?? '') ?>">
    <button>Confirmar pedido</button>
  </form>
<?php endif; include 'footer.php'; ?>
