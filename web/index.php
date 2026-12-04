<?php include 'header.php';
// F-03 corregido: consulta preparada; el término se escapa para LIKE.
$q = mb_substr(trim($_GET['q'] ?? ''), 0, 100);
$like = '%' . addcslashes($q, '%_\\') . '%';
$st = $db->prepare('SELECT id, nombre, descripcion, precio, stock FROM productos WHERE nombre LIKE ? ORDER BY id');
$st->bind_param('s', $like);
$st->execute();
$res = $st->get_result();
?>
<form method="get"><input name="q" placeholder="Buscar producto..." value="<?= h($q) ?>"></form>
<div class="grid">
<?php while ($p = $res->fetch_assoc()): ?>
  <div class="card">
    <h3><?= h($p['nombre']) ?></h3>
    <p><?= h($p['descripcion']) ?></p>
    <p class="precio"><?= clp($p['precio']) ?></p>
    <p>Stock: <?= (int)$p['stock'] ?></p>
    <form method="post" action="carrito.php">
      <?= csrf_field() ?>
      <input type="hidden" name="agregar" value="<?= (int)$p['id'] ?>">
      <button>Agregar al carrito</button>
    </form>
  </div>
<?php endwhile; ?>
</div>
<?php include 'footer.php'; ?>
