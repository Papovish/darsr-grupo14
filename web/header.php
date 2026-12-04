<?php require_once 'config.php'; $n = array_sum($_SESSION['carrito']); ?>
<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>TecnoNorte - Tienda</title>
<style>
body{font-family:Arial,sans-serif;margin:0;background:#f4f5f7;color:#222}
header{background:#1f2a44;color:#fff;padding:12px 24px;display:flex;justify-content:space-between;align-items:center}
header a{color:#fff;margin-left:16px;text-decoration:none}
main{max-width:960px;margin:24px auto;padding:0 16px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:16px}
.card{background:#fff;border-radius:8px;padding:16px;box-shadow:0 1px 3px rgba(0,0,0,.1)}
.precio{font-size:20px;font-weight:bold;color:#c8102e}
button,.btn{background:#c8102e;color:#fff;border:0;padding:8px 14px;border-radius:4px;cursor:pointer;text-decoration:none;display:inline-block}
table{width:100%;border-collapse:collapse;background:#fff}
td,th{padding:8px;border-bottom:1px solid #ddd;text-align:left}
input{padding:7px;width:100%;box-sizing:border-box;margin:4px 0 10px}
</style></head><body>
<header><strong>TecnoNorte</strong>
<nav><a href="index.php">Productos</a><a href="carrito.php">Carrito (<?= $n ?>)</a><a href="admin.php">Admin</a></nav></header>
<main>
