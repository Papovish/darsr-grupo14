/* darsr-grupo14 · Sistema de gestión de riesgos y migración (TecnoNorte)
 * Todo corre en el navegador: datos en localStorage, exportación/importación JSON y PDF generado en el cliente.
 * R = P × I · Bajo 1–5 · Medio 6–9 · Alto 10–16 · Crítico 17–25
 */
(function () {
  "use strict";

  var KEY = "darsr-g14:v1";
  var DATA_URL = "data/proyecto-grupo14.json";
  var S = null;                       // estado completo del proyecto
  var OPCIONES = ["Mitigar", "Transferir", "Evitar", "Aceptar"];
  var ESTADOS_ETAPA = ["Pendiente", "En curso", "Completada"];
  var RESULTADOS = ["Pendiente", "Aprobado", "Fallido"];

  // ---------- utilidades ----------
  function $(s, el) { return (el || document).querySelector(s); }
  function esc(s) {
    return String(s === undefined || s === null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function nivel(v) { return v <= 5 ? "Bajo" : v <= 9 ? "Medio" : v <= 16 ? "Alto" : "Crítico"; }
  function clase(n) { return { "Bajo": "bajo", "Medio": "medio", "Alto": "alto", "Crítico": "critico" }[n]; }
  function badge(v) { var n = nivel(v); return '<span class="nivel ' + clase(n) + '">' + n + " (" + v + ")</span>"; }
  function R(r) { return r.P * r.I; }
  function RR(r) { return r.residual.P * r.residual.I; }
  function umbral() { return S.alcance.criterio_aceptacion.umbral_maximo_residual; }
  function ctrl(id) {
    var c = (window.ISO27001_ANEXO_A || []).filter(function (x) { return x.id === id; })[0];
    return c ? c.id + " " + c.nombre : (id ? id : "— sin control —");
  }
  function byId(list, id) { return list.filter(function (x) { return x.id === id; })[0]; }
  function riesgosOrdenados() {
    return S.riesgos.slice().sort(function (a, b) {
      var d = R(b) - R(a);
      return d !== 0 ? d : (a.id < b.id ? -1 : 1);
    });
  }
  function setPath(obj, path, val) {
    var ks = path.split("."), o = obj;
    for (var i = 0; i < ks.length - 1; i++) { if (o[ks[i]] === undefined) o[ks[i]] = {}; o = o[ks[i]]; }
    o[ks[ks.length - 1]] = val;
  }
  function getPath(obj, path) {
    return path.split(".").reduce(function (o, k) { return o == null ? o : o[k]; }, obj);
  }
  function lista(txt) { return String(txt || "").split("\n").map(function (s) { return s.trim(); }).filter(Boolean); }
  function csvLista(txt) { return String(txt || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean); }
  function toast(msg) {
    var t = $("#toast"); t.textContent = msg; t.classList.add("on");
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove("on"); }, 1800);
  }
  function opts(list, sel, etiqueta) {
    return list.map(function (v) {
      return '<option value="' + esc(v) + '"' + (String(v) === String(sel) ? " selected" : "") + ">" + esc(etiqueta ? etiqueta(v) : v) + "</option>";
    }).join("");
  }
  function numOpts(max, sel) {
    var h = ""; for (var i = 1; i <= max; i++) h += '<option value="' + i + '"' + (i === Number(sel) ? " selected" : "") + ">" + i + "</option>";
    return h;
  }
  function nextId(list, prefix, pad) {
    var n = 0;
    list.forEach(function (x) {
      var m = String(x.id).match(/(\d+)$/); if (m) n = Math.max(n, parseInt(m[1], 10));
    });
    return prefix + String(n + 1).padStart(pad || 2, "0");
  }
  function collArr(name) {
    switch (name) {
      case "activos": return S.activos;
      case "hallazgos": return S.hallazgos;
      case "riesgos": return S.riesgos;
      case "etapas": return S.migracion.etapas;
      case "evidencias": return S.migracion.evidencias;
      case "pruebas": return S.verificacion.pruebas;
      case "especificas": return S.politica.especificas;
    }
    return null;
  }

  // ---------- persistencia ----------
  function recalcularPrioridad() {
    riesgosOrdenados().forEach(function (r, i) { r.tratamiento = r.tratamiento || {}; r.tratamiento.prioridad = i + 1; });
  }
  function save(msg) {
    recalcularPrioridad();
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast("No se pudo guardar en el navegador"); return; }
    if (msg !== false) toast(msg || "Guardado");
  }
  function cargarSeed() {
    return fetch(DATA_URL).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }

  // ---------- vistas ----------
  var VIEWS = {};

  VIEWS.panel = function () {
    var niveles = { "Bajo": 0, "Medio": 0, "Alto": 0, "Crítico": 0 };
    S.riesgos.forEach(function (r) { niveles[nivel(R(r))]++; });
    var controles = {}; S.riesgos.forEach(function (r) { if (r.tratamiento && r.tratamiento.control && r.tratamiento.opcion !== "Aceptar") controles[r.tratamiento.control] = 1; });
    var nCtrl = Object.keys(controles).length;
    var avance = S.migracion.etapas.length ? Math.round(S.migracion.etapas.reduce(function (a, e) { return a + e.avance; }, 0) / S.migracion.etapas.length) : 0;
    var sobre = S.riesgos.filter(function (r) { return RR(r) > umbral(); }).length;
    var kpis = [
      [S.activos.length, "Activos en inventario"],
      [S.riesgos.length, "Riesgos identificados"],
      [niveles["Alto"] + niveles["Crítico"], "Riesgos altos o críticos"],
      [nCtrl, "Controles ISO aplicados"],
      [avance + " %", "Avance de la migración"],
      [sobre, "Riesgos residuales sobre el criterio"]
    ].map(function (k) { return '<div class="kpi"><b>' + esc(k[0]) + "</b><span>" + esc(k[1]) + "</span></div>"; }).join("");
    var barras = ["Bajo", "Medio", "Alto", "Crítico"].map(function (n) {
      var pct = S.riesgos.length ? Math.round(niveles[n] / S.riesgos.length * 100) : 0;
      return '<div class="mini">' + n + " · " + niveles[n] + '</div><div class="barra"><div style="width:' + pct + '%;background:' + ({ Bajo: "#2e7d32", Medio: "#f9a825", Alto: "#ef6c00", "Crítico": "#c62828" }[n]) + '"></div></div>';
    }).join("<br>");
    var top = riesgosOrdenados().slice(0, 5).map(function (r) {
      return "<tr><td>" + esc(r.id) + "</td><td>" + esc(r.descripcion) + "</td><td>" + badge(R(r)) + "</td></tr>";
    }).join("");
    return '<h2>Panel de resumen</h2><p class="sub">Indicadores calculados automáticamente a partir de los datos registrados.</p>' +
      '<div class="kpis">' + kpis + "</div>" +
      '<div class="card"><h3>Distribución de riesgos inherentes</h3>' + barras + "</div>" +
      '<div class="card"><h3>Top 5 por prioridad</h3><table><tr><th>ID</th><th>Descripción</th><th>R</th></tr>' + top + "</table></div>";
  };

  VIEWS.alcance = function () {
    var a = S.alcance;
    return '<h2>Alcance del SGSI y criterio de aceptación</h2><p class="sub">Definido antes de la evaluación de riesgos.</p>' +
      '<div class="card"><label>Alcance del SGSI</label><textarea data-path="alcance.sgsi">' + esc(a.sgsi) + "</textarea>" +
      "<label>Objetivos de la migración (uno por línea)</label><textarea data-path=\"alcance.objetivos_migracion\" data-list>" + esc(a.objetivos_migracion.join("\n")) + "</textarea>" +
      "<label>Exclusiones (una por línea)</label><textarea data-path=\"alcance.exclusiones\" data-list>" + esc(a.exclusiones.join("\n")) + "</textarea></div>" +
      '<div class="card"><h3>Criterio de aceptación del riesgo</h3><div class="row">' +
      '<div><label>Umbral máximo de riesgo residual (R ≤)</label><input type="number" min="1" max="25" data-path="alcance.criterio_aceptacion.umbral_maximo_residual" data-num value="' + esc(a.criterio_aceptacion.umbral_maximo_residual) + '"></div></div>' +
      '<label>Descripción</label><textarea data-path="alcance.criterio_aceptacion.descripcion">' + esc(a.criterio_aceptacion.descripcion) + "</textarea>" +
      '<p class="mini">Niveles: Bajo 1–5 · Medio 6–9 · Alto 10–16 · Crítico 17–25.</p></div>';
  };

  VIEWS.inventario = function () {
    var filas = S.activos.map(function (a) {
      return "<tr><td>" + esc(a.id) + "</td><td>" + esc(a.nombre) + "</td><td>" + esc(a.tipo) + "</td><td>" + esc(a.zona) + "</td><td>" + esc(a.ip) +
        "</td><td>" + esc(a.servicio) + "</td><td>" + esc(a.clasificacion) + "</td><td>" + esc(a.responsable) +
        '</td><td><button class="peligro" data-act="del" data-coll="activos" data-id="' + esc(a.id) + '">Eliminar</button></td></tr>';
    }).join("");
    return '<h2>Inventario de activos on premise y cloud</h2><p class="sub">Activos con tipo, zona, IP, servicio, clasificación de la información y responsable.</p>' +
      '<div class="card"><table><tr><th>ID</th><th>Activo</th><th>Tipo</th><th>Zona</th><th>IP</th><th>Servicio</th><th>Clasificación</th><th>Responsable</th><th></th></tr>' + filas + "</table></div>" +
      '<div class="card"><h3>Agregar activo</h3><div class="row">' +
      '<div><label>Nombre</label><input data-new="nombre"></div><div><label>Tipo</label><input data-new="tipo"></div>' +
      '<div><label>Zona</label><input data-new="zona"></div><div><label>IP</label><input data-new="ip"></div>' +
      '<div><label>Servicio</label><input data-new="servicio"></div>' +
      '<div><label>Clasificación</label><select data-new="clasificacion">' + opts(["Pública", "Interna", "Confidencial", "Confidencial (datos personales)", "Restringida"], "Interna") + "</select></div>" +
      '<div><label>Responsable</label><input data-new="responsable"></div>' +
      '<div><button data-act="add" data-coll="activos">Agregar</button></div></div></div>';
  };

  VIEWS.identificacion = function () {
    var filas = S.hallazgos.map(function (h) {
      var a = byId(S.activos, h.activo);
      return "<tr><td>" + esc(h.id) + "</td><td>" + esc(a ? a.nombre : h.activo) + "</td><td>" + esc(h.amenaza) + "</td><td>" + esc(h.vulnerabilidad) +
        "</td><td>" + esc(h.evidencia) + '</td><td><button class="peligro" data-act="del" data-coll="hallazgos" data-id="' + esc(h.id) + '">Eliminar</button></td></tr>';
    }).join("");
    var optA = S.activos.map(function (a) { return '<option value="' + esc(a.id) + '">' + esc(a.id + " · " + a.nombre) + "</option>"; }).join("");
    return '<h2>Identificación de amenazas y vulnerabilidades</h2><p class="sub">Cada hallazgo se asocia a un activo y se respalda con evidencia.</p>' +
      '<div class="card"><table><tr><th>ID</th><th>Activo</th><th>Amenaza</th><th>Vulnerabilidad</th><th>Evidencia</th><th></th></tr>' + filas + "</table></div>" +
      '<div class="card"><h3>Agregar hallazgo</h3><div class="row">' +
      '<div><label>Activo</label><select data-new="activo">' + optA + "</select></div>" +
      '<div><label>Amenaza</label><input data-new="amenaza"></div>' +
      '<div><label>Vulnerabilidad</label><input data-new="vulnerabilidad"></div>' +
      '<div><label>Evidencia (archivo:línea o captura)</label><input data-new="evidencia"></div>' +
      '<div><button data-act="add" data-coll="hallazgos">Agregar</button></div></div></div>';
  };

  VIEWS.matriz = function () {
    var orden = riesgosOrdenados();
    // Mapa de calor 5×5: filas P (5→1), columnas I (1→5)
    var heat = '<div class="heat"><div class="eje">P \\ I</div>';
    for (var i = 1; i <= 5; i++) heat += '<div class="eje">' + i + "</div>";
    for (var p = 5; p >= 1; p--) {
      heat += '<div class="eje">' + p + "</div>";
      for (var q = 1; q <= 5; q++) {
        var ids = S.riesgos.filter(function (r) { return r.P === p && r.I === q; }).map(function (r) { return r.id; });
        var n = nivel(p * q), col = { Bajo: "#c8e6c9", Medio: "#fff59d", Alto: "#ffb74d", "Crítico": "#e57373" }[n];
        heat += '<div style="background:' + col + '">' + ids.map(esc).join("<br>") + "</div>";
      }
    }
    heat += "</div>";
    var filas = orden.map(function (r) {
      var sinJust = (!r.fuente_P || !r.fuente_I) ? '<div class="alerta">Falta fuente de datos para P o I.</div>' : "";
      return "<tr><td>" + esc(r.id) + "</td><td>" + esc(r.descripcion) + sinJust + "</td><td>" + esc(r.activo) +
        '</td><td><select data-coll="riesgos" data-id="' + esc(r.id) + '" data-field="P" data-num>' + numOpts(5, r.P) + "</select>" +
        '<input class="mini" style="margin-top:4px" data-coll="riesgos" data-id="' + esc(r.id) + '" data-field="fuente_P" value="' + esc(r.fuente_P) + '" placeholder="Fuente de P"></td>' +
        '<td><select data-coll="riesgos" data-id="' + esc(r.id) + '" data-field="I" data-num>' + numOpts(5, r.I) + "</select>" +
        '<input class="mini" style="margin-top:4px" data-coll="riesgos" data-id="' + esc(r.id) + '" data-field="fuente_I" value="' + esc(r.fuente_I) + '" placeholder="Fuente de I"></td>' +
        "<td>" + badge(R(r)) + "</td><td>" + esc(r.tratamiento && r.tratamiento.prioridad) + "</td></tr>";
    }).join("");
    var optA = S.activos.map(function (a) { return '<option value="' + esc(a.id) + '">' + esc(a.id + " · " + a.nombre) + "</option>"; }).join("");
    return '<h2>Matriz de riesgos inherentes</h2><p class="sub">R = P × I. Priorización automática por valor de R (desempate por ID).</p>' +
      '<div class="card"><h3>Mapa de calor 5×5</h3>' + heat + "</div>" +
      '<div class="card"><table><tr><th>ID</th><th>Descripción</th><th>Activo</th><th>P (probabilidad)</th><th>I (impacto)</th><th>R</th><th>Prioridad</th></tr>' + filas + "</table></div>" +
      '<div class="card"><h3>Agregar riesgo</h3><div class="row">' +
      '<div><label>Activo</label><select data-new="activo">' + optA + "</select></div>" +
      '<div style="grid-column: span 2"><label>Descripción</label><input data-new="descripcion"></div>' +
      '<div><label>P</label><select data-new="P">' + numOpts(5, 3) + "</select></div>" +
      '<div><label>I</label><select data-new="I">' + numOpts(5, 3) + "</select></div>" +
      '<div><label>Fuente de P</label><input data-new="fuente_P"></div>' +
      '<div><label>Fuente de I</label><input data-new="fuente_I"></div>' +
      '<div><label>Hallazgos (F-xx, separados por coma)</label><input data-new="hallazgos"></div>' +
      '<div><button data-act="add" data-coll="riesgos">Agregar</button></div></div></div>';
  };

  VIEWS.tratamiento = function () {
    var filas = riesgosOrdenados().map(function (r) {
      var t = r.tratamiento || {};
      var falta = R(r) >= 10 && !t.control;
      var ctrlOpts = '<option value="">— sin control —</option>' + (window.ISO27001_ANEXO_A || []).map(function (c) {
        return '<option value="' + esc(c.id) + '"' + (c.id === t.control ? " selected" : "") + ">" + esc(c.id + " " + c.nombre) + "</option>";
      }).join("");
      return "<tr><td>" + esc(t.prioridad) + "</td><td>" + esc(r.id) + "<br>" + badge(R(r)) + "</td><td>" + esc(r.descripcion) +
        (falta ? '<div class="alerta">Riesgo ' + nivel(R(r)) + " sin control asignado.</div>" : "") +
        '</td><td><select data-coll="riesgos" data-id="' + esc(r.id) + '" data-field="tratamiento.opcion">' + opts(OPCIONES, t.opcion) + "</select></td>" +
        '<td><select data-coll="riesgos" data-id="' + esc(r.id) + '" data-field="tratamiento.control">' + ctrlOpts + "</select></td>" +
        '<td><input data-coll="riesgos" data-id="' + esc(r.id) + '" data-field="tratamiento.responsable" value="' + esc(t.responsable) + '"></td></tr>';
    }).join("");
    var altos = S.riesgos.filter(function (r) { return R(r) >= 10; }).length;
    var sinCtrl = S.riesgos.filter(function (r) { return R(r) >= 10 && (!r.tratamiento || !r.tratamiento.control); }).length;
    return '<h2>Tratamiento de riesgos</h2><p class="sub">Opción y control del Anexo A de ISO/IEC 27001:2022. Los riesgos alto y crítico requieren control asignado.</p>' +
      (sinCtrl ? '<div class="alerta">' + sinCtrl + " de " + altos + " riesgos altos o críticos no tienen control asignado.</div>" : '<div class="ok">Todos los riesgos altos o críticos tienen control asignado.</div>') +
      '<div class="card"><table><tr><th>Prioridad</th><th>Riesgo</th><th>Descripción</th><th>Opción</th><th>Control ISO 27001:2022</th><th>Responsable</th></tr>' + filas + "</table></div>";
  };

  VIEWS.migracion = function () {
    var m = S.migracion;
    var avance = m.etapas.length ? Math.round(m.etapas.reduce(function (a, e) { return a + e.avance; }, 0) / m.etapas.length) : 0;
    var etapas = m.etapas.map(function (e) {
      return "<tr><td>" + esc(e.id) + "</td><td>" + esc(e.nombre) +
        '</td><td><select data-coll="etapas" data-id="' + esc(e.id) + '" data-field="estado">' + opts(ESTADOS_ETAPA, e.estado) + "</select></td>" +
        '<td><input type="number" min="0" max="100" data-coll="etapas" data-id="' + esc(e.id) + '" data-field="avance" data-num value="' + esc(e.avance) + '"></td>' +
        '<td><textarea data-coll="etapas" data-id="' + esc(e.id) + '" data-field="detalle">' + esc(e.detalle) + "</textarea></td></tr>";
    }).join("");
    var resp = m.responsabilidad_compartida.map(function (x) {
      return "<tr><td>" + esc(x.componente) + "</td><td>" + esc(x.aws) + "</td><td>" + esc(x.grupo) + "</td></tr>";
    }).join("");
    var evid = m.evidencias.map(function (x) {
      return "<tr><td>" + esc(x.id) + "</td><td>" + esc(x.etapa) + "</td><td>" + esc(x.tipo) + "</td><td>" + esc(x.descripcion) +
        '</td><td><button class="peligro" data-act="del" data-coll="evidencias" data-id="' + esc(x.id) + '">Eliminar</button></td></tr>';
    }).join("");
    var optE = m.etapas.map(function (e) { return '<option value="' + esc(e.id) + '">' + esc(e.id + " · " + e.nombre) + "</option>"; }).join("");
    return '<h2>Plan de migración a AWS</h2><p class="sub">Etapas, arquitectura, responsabilidad compartida y evidencias de implementación.</p>' +
      '<div class="card"><h3>Avance general: ' + avance + ' %</h3><div class="barra"><div style="width:' + avance + '%"></div></div></div>' +
      '<div class="card"><label>Arquitectura AWS</label><textarea data-path="migracion.arquitectura" style="min-height:120px">' + esc(m.arquitectura) + "</textarea></div>" +
      '<div class="card"><h3>Etapas</h3><table><tr><th>ID</th><th>Etapa</th><th>Estado</th><th>Avance %</th><th>Detalle</th></tr>' + etapas + "</table></div>" +
      '<div class="card"><h3>Responsabilidad compartida</h3><table><tr><th>Componente</th><th>AWS</th><th>Grupo</th></tr>' + resp + "</table></div>" +
      '<div class="card"><h3>Evidencias de implementación</h3><table><tr><th>ID</th><th>Etapa</th><th>Tipo</th><th>Descripción</th><th></th></tr>' + evid + "</table>" +
      '<h3 style="margin-top:14px">Agregar evidencia</h3><div class="row">' +
      '<div><label>Etapa</label><select data-new="etapa">' + optE + "</select></div>" +
      '<div><label>Tipo</label><select data-new="tipo">' + opts(["Identificadores de recursos", "Reglas configuradas", "Captura de consola", "Prueba de funcionamiento", "Identificador de recurso"], "Identificadores de recursos") + "</select></div>" +
      '<div style="grid-column: span 2"><label>Descripción (identificadores, reglas, ruta de captura)</label><input data-new="descripcion"></div>' +
      '<div><button data-act="add" data-coll="evidencias">Agregar</button></div></div></div>';
  };

  VIEWS.verificacion = function () {
    var pruebas = S.verificacion.pruebas.map(function (p) {
      return "<tr><td>" + esc(p.id) + "</td><td>" + esc(p.nombre) + "</td><td>" + esc(p.metodo) +
        '</td><td><select data-coll="pruebas" data-id="' + esc(p.id) + '" data-field="resultado">' + opts(RESULTADOS, p.resultado) + "</select></td>" +
        '<td><textarea data-coll="pruebas" data-id="' + esc(p.id) + '" data-field="evidencia">' + esc(p.evidencia) + "</textarea></td></tr>";
    }).join("");
    var residual = riesgosOrdenados().map(function (r) {
      var rr = RR(r), ok = rr <= umbral();
      return "<tr><td>" + esc(r.id) + "</td><td>" + badge(R(r)) + "</td>" +
        '<td><select data-coll="riesgos" data-id="' + esc(r.id) + '" data-field="residual.P" data-num>' + numOpts(5, r.residual.P) + "</select></td>" +
        '<td><select data-coll="riesgos" data-id="' + esc(r.id) + '" data-field="residual.I" data-num>' + numOpts(5, r.residual.I) + "</select></td>" +
        "<td>" + badge(rr) + "</td><td>" + (ok ? '<span class="nivel bajo">Cumple</span>' : '<span class="nivel critico">Requiere nuevo tratamiento</span>') +
        (r.nota_residual ? '<div class="mini">' + esc(r.nota_residual) + "</div>" : "") + "</td></tr>";
    }).join("");
    var sobre = S.riesgos.filter(function (r) { return RR(r) > umbral(); }).length;
    return '<h2>Verificación y riesgo residual</h2><p class="sub">Resultados de las pruebas y comparación del riesgo residual con el criterio de aceptación (R ≤ ' + umbral() + ").</p>" +
      '<div class="card"><h3>Pruebas de verificación</h3><table><tr><th>ID</th><th>Prueba</th><th>Método</th><th>Resultado</th><th>Evidencia</th></tr>' + pruebas + "</table></div>" +
      '<div class="card"><h3>Riesgo residual vs. inherente</h3>' +
      (sobre ? '<div class="alerta">' + sobre + " riesgo(s) superan el criterio de aceptación.</div>" : '<div class="ok">Todos los riesgos residuales cumplen el criterio de aceptación.</div>') +
      '<table><tr><th>ID</th><th>R inherente</th><th>P residual</th><th>I residual</th><th>R residual</th><th>Criterio</th></tr>' + residual + "</table></div>";
  };

  VIEWS.politica = function () {
    var g = S.politica.general;
    var roles = g.roles.map(function (r) { return "<tr><td>" + esc(r.rol) + "</td><td>" + esc(r.responsabilidad) + "</td></tr>"; }).join("");
    var espec = S.politica.especificas.map(function (e) {
      var inv = e.riesgos.filter(function (id) { return !byId(S.riesgos, id); });
      return '<div class="card"><h3>' + esc(e.id) + " · " + esc(e.ambito) + "</h3>" +
        (inv.length ? '<div class="alerta">IDs de riesgo inexistentes: ' + esc(inv.join(", ")) + "</div>" : "") +
        '<label>Objetivo</label><textarea data-coll="especificas" data-id="' + esc(e.id) + '" data-field="objetivo">' + esc(e.objetivo) + "</textarea>" +
        '<label>Riesgos que mitiga (IDs separados por coma)</label><input data-coll="especificas" data-id="' + esc(e.id) + '" data-field="riesgos" data-csv value="' + esc(e.riesgos.join(", ")) + '">' +
        '<label>Lineamientos (uno por línea)</label><textarea data-coll="especificas" data-id="' + esc(e.id) + '" data-field="lineamientos" data-list>' + esc(e.lineamientos.join("\n")) + "</textarea>" +
        '<label>Controles ISO 27001:2022 (IDs separados por coma)</label><input data-coll="especificas" data-id="' + esc(e.id) + '" data-field="control_iso" data-csv value="' + esc(e.control_iso.join(", ")) + '"></div>';
    }).join("");
    return '<h2>Política de seguridad de la información</h2><p class="sub">Política general y políticas específicas trazables a los riesgos.</p>' +
      '<div class="card"><h3>Política general</h3>' +
      '<label>Objetivo</label><textarea data-path="politica.general.objetivo">' + esc(g.objetivo) + "</textarea>" +
      '<label>Alcance</label><textarea data-path="politica.general.alcance">' + esc(g.alcance) + "</textarea>" +
      '<label>Marco normativo (uno por línea)</label><textarea data-path="politica.general.marco_normativo" data-list>' + esc(g.marco_normativo.join("\n")) + "</textarea>" +
      '<label>Lineamientos (uno por línea)</label><textarea data-path="politica.general.lineamientos" data-list style="min-height:110px">' + esc(g.lineamientos.join("\n")) + "</textarea>" +
      '<label>Roles y responsabilidades</label><table><tr><th>Rol</th><th>Responsabilidad</th></tr>' + roles + "</table>" +
      '<label>Sanciones</label><textarea data-path="politica.general.sanciones">' + esc(g.sanciones) + "</textarea>" +
      '<label>Ciclo de revisión</label><input data-path="politica.general.ciclo_revision" value="' + esc(g.ciclo_revision) + '"></div>' +
      "<h3>Políticas específicas</h3>" + espec;
  };

  VIEWS.documento = function () {
    var sinCtrl = S.riesgos.filter(function (r) { return R(r) >= 10 && (!r.tratamiento || !r.tratamiento.control); }).length;
    var sobre = S.riesgos.filter(function (r) { return RR(r) > umbral(); }).length;
    var etapasIncompletas = S.migracion.etapas.filter(function (e) { return e.estado !== "Completada"; }).length;
    var pendientes = S.verificacion.pruebas.filter(function (p) { return p.resultado !== "Aprobado"; }).length;
    var checks = [
      [sinCtrl === 0, "Riesgos altos o críticos con control asignado"],
      [sobre === 0, "Riesgos residuales dentro del criterio de aceptación"],
      [etapasIncompletas === 0, "Etapas de migración completadas"],
      [pendientes === 0, "Pruebas de verificación aprobadas"],
      [S.meta.integrantes.every(function (x) { return x.indexOf("[") !== 0; }), "Integrantes completados en portada"],
      [S.meta.url_repositorio.indexOf("[") === -1, "URL del repositorio completada"]
    ];
    var lista = checks.map(function (c) { return '<div class="' + (c[0] ? "ok" : "alerta") + '">' + (c[0] ? "✔ " : "✖ ") + esc(c[1]) + "</div>"; }).join("");
    var secciones = ["Portada", "Panel de resumen", "Alcance del SGSI y criterio de aceptación", "Inventario de activos on premise",
      "Amenazas, vulnerabilidades y evidencias", "Matriz de riesgo inherente (tabla y matriz de calor)", "Plan de tratamiento con controles ISO/IEC 27001:2022",
      "Plan de migración, arquitectura AWS, responsabilidad compartida y evidencias", "Verificación: pruebas y riesgo residual comparado con el inherente",
      "Política de seguridad y políticas específicas"];
    return '<h2>Documento técnico en PDF</h2><p class="sub">El PDF se genera en el navegador a partir de los datos registrados en este sistema.</p>' +
      '<div class="card"><h3>Revisión previa</h3>' + lista + "</div>" +
      '<div class="card"><h3>Estructura del documento</h3><ol>' + secciones.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ol>" +
      '<button data-act="pdf">Generar PDF</button></div>';
  };

  VIEWS.datos = function () {
    var tam = (localStorage.getItem(KEY) || "").length;
    return '<h2>Datos del proyecto (JSON)</h2><p class="sub">Los datos se guardan en este navegador. Exporta el JSON para respaldarlos o llevarlos a otro equipo.</p>' +
      '<div class="card"><h3>Exportar</h3><p class="mini">Archivo para el repositorio: data/proyecto-grupo14.json · ' + Math.round(tam / 1024) + ' KB almacenados.</p>' +
      '<button data-act="export">Descargar proyecto-grupo14.json</button></div>' +
      '<div class="card"><h3>Importar</h3><p class="mini">Reemplaza los datos actuales. Se valida la estructura antes de aplicar.</p>' +
      '<input type="file" accept="application/json" id="importar"></div>' +
      '<div class="card"><h3>Restaurar datos originales</h3><p class="mini">Vuelve a cargar data/proyecto-grupo14.json y descarta los cambios locales.</p>' +
      '<button class="peligro" data-act="reset">Restaurar</button></div>';
  };

  // ---------- acciones ----------
  var NUEVO = {
    activos: function (id, v) { return { id: id, nombre: v.nombre, tipo: v.tipo, zona: v.zona, ip: v.ip, servicio: v.servicio, clasificacion: v.clasificacion, responsable: v.responsable }; },
    hallazgos: function (id, v) { return { id: id, activo: v.activo, amenaza: v.amenaza, vulnerabilidad: v.vulnerabilidad, evidencia: v.evidencia }; },
    riesgos: function (id, v) {
      return { id: id, activo: v.activo, hallazgos: csvLista(v.hallazgos), descripcion: v.descripcion, tipo: "Inherente",
        P: Number(v.P) || 3, I: Number(v.I) || 3, fuente_P: v.fuente_P, fuente_I: v.fuente_I,
        tratamiento: { opcion: "Mitigar", control: "", responsable: "", prioridad: 0 },
        etapa_migracion: "E6", residual: { P: 1, I: 1 }, pruebas: [] };
    },
    evidencias: function (id, v) { return { id: id, etapa: v.etapa, tipo: v.tipo, descripcion: v.descripcion }; }
  };
  var PREFIJO = { activos: ["A-", 2], hallazgos: ["F-", 2], riesgos: ["R-G14-", 2], evidencias: ["EV-", 2] };

  function leerNuevos(root) {
    var v = {};
    root.querySelectorAll("[data-new]").forEach(function (el) { v[el.getAttribute("data-new")] = el.value; });
    return v;
  }

  function accion(act, el) {
    if (act === "add") {
      var coll = el.getAttribute("data-coll");
      var card = el.closest(".card") || document;
      var v = leerNuevos(card);
      var arr = collArr(coll);
      if (coll === "riesgos" && !v.descripcion) { toast("Escribe la descripción del riesgo"); return; }
      if (coll === "activos" && !v.nombre) { toast("Escribe el nombre del activo"); return; }
      if (coll === "hallazgos" && !v.amenaza) { toast("Escribe la amenaza"); return; }
      var id = nextId(arr, PREFIJO[coll][0], PREFIJO[coll][1]);
      arr.push(NUEVO[coll](id, v));
      save("Agregado " + id);
      return render();
    }
    if (act === "del") {
      var c = el.getAttribute("data-coll"), idd = el.getAttribute("data-id");
      if (!confirm("¿Eliminar " + idd + "?")) return;
      var list = collArr(c);
      var i = list.findIndex(function (x) { return x.id === idd; });
      if (i >= 0) list.splice(i, 1);
      save("Eliminado " + idd);
      return render();
    }
    if (act === "export") {
      save(false);
      var blob = new Blob([JSON.stringify(S, null, 2)], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "proyecto-grupo14.json"; a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      return;
    }
    if (act === "reset") {
      if (!confirm("Se descartarán los cambios locales. ¿Continuar?")) return;
      cargarSeed().then(function (d) { S = d; save("Datos restaurados"); render(); })
        .catch(function () { toast("No se pudo cargar el archivo original"); });
      return;
    }
    if (act === "pdf") return generarPDF();
  }

  // ---------- eventos ----------
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]");
    if (b) accion(b.getAttribute("data-act"), b);
  });

  document.addEventListener("change", function (e) {
    var t = e.target;
    if (t.id === "importar") return importar(t);
    if (!S) return;
    if (t.hasAttribute("data-path")) {
      var val = t.hasAttribute("data-list") ? lista(t.value) : (t.hasAttribute("data-num") ? Number(t.value) : t.value);
      setPath(S, t.getAttribute("data-path"), val);
      return save();
    }
    if (t.hasAttribute("data-coll")) {
      var arr = collArr(t.getAttribute("data-coll"));
      var item = byId(arr, t.getAttribute("data-id"));
      if (!item) return;
      var v2 = t.value;
      if (t.hasAttribute("data-num")) v2 = Number(v2);
      if (t.hasAttribute("data-list")) v2 = lista(v2);
      if (t.hasAttribute("data-csv")) v2 = csvLista(v2);
      if (t.getAttribute("data-field") === "tratamiento.control" && v2 === "") v2 = "";
      setPath(item, t.getAttribute("data-field"), v2);
      return save();
    }
  });

  function importar(input) {
    var f = input.files && input.files[0];
    if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var d = JSON.parse(r.result);
        ["activos", "hallazgos", "riesgos"].forEach(function (k) { if (!Array.isArray(d[k])) throw new Error(k); });
        if (!d.migracion || !d.verificacion || !d.politica || !d.alcance || !d.meta) throw new Error("estructura");
        S = d; save("Importado"); render();
      } catch (err) { toast("JSON no válido: " + err.message); }
    };
    r.readAsText(f);
  }

  // ---------- PDF ----------
  function pdfTxt(s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/×/g, "x").replace(/→/g, "->").replace(/≤/g, "<=").replace(/✔/g, "OK").replace(/✖/g, "X");
  }
  function generarPDF() {
    if (!window.jspdf || !window.jspdf.jsPDF) { toast("No se cargó jsPDF (se requiere conexión)"); return; }
    var jsPDF = window.jspdf.jsPDF;
    var doc = new jsPDF({ unit: "mm", format: "a4" });
    var M = 15, W = 210, y = 20;
    var COL = { azul: [31, 42, 68] };
    var FILL = { Bajo: [200, 230, 201], Medio: [255, 245, 157], Alto: [255, 183, 77], "Crítico": [229, 115, 115] };

    function nuevaPag() { doc.addPage(); y = 20; }
    function asegurar(h) { if (y + h > 280) nuevaPag(); }
    function titulo(t) {
      asegurar(14); doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.setTextColor(31, 42, 68);
      doc.text(pdfTxt(t), M, y); y += 8; doc.setTextColor(30);
    }
    function parrafo(t, sz) {
      doc.setFont("helvetica", "normal"); doc.setFontSize(sz || 10);
      var lines = doc.splitTextToSize(pdfTxt(t), W - 2 * M);
      asegurar(lines.length * 5 + 2); doc.text(lines, M, y); y += lines.length * 5 + 3;
    }
    function tabla(head, body, extra) {
      doc.autoTable(Object.assign({
        startY: y, head: [head], body: body.map(function (r) { return r.map(pdfTxt); }),
        margin: { left: M, right: M }, styles: { fontSize: 8, cellPadding: 1.6, overflow: "linebreak" },
        headStyles: { fillColor: COL.azul, textColor: 255 }
      }, extra || {}));
      y = doc.lastAutoTable.finalY + 8;
    }

    // Portada
    doc.setFillColor(31, 42, 68); doc.rect(0, 0, W, 70, "F");
    doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(20);
    doc.text("Migración segura de TecnoNorte a AWS", M, 30);
    doc.setFontSize(13); doc.text("Sistema de Gestión de Riesgos – Documento técnico", M, 42);
    doc.setTextColor(30); doc.setFontSize(11); doc.setFont("helvetica", "normal");
    var y0 = 85;
    [["Grupo", "Grupo " + S.meta.grupo],
     ["Integrantes", S.meta.integrantes.join("; ")],
     ["Fecha", S.meta.fecha],
     ["URL del sistema", S.meta.url_sistema],
     ["URL del repositorio", S.meta.url_repositorio],
     ["Asignatura", "Diseño de Arquitectura de Redes Seguras · INACAP La Serena"]].forEach(function (f) {
      doc.setFont("helvetica", "bold"); doc.text(pdfTxt(f[0]) + ":", M, y0);
      doc.setFont("helvetica", "normal"); var l = doc.splitTextToSize(pdfTxt(f[1]), 130); doc.text(l, M + 50, y0); y0 += 8 + (l.length - 1) * 5;
    });
    nuevaPag();

    // 1 Panel
    var niv = { "Bajo": 0, "Medio": 0, "Alto": 0, "Crítico": 0 };
    S.riesgos.forEach(function (r) { niv[nivel(R(r))]++; });
    var avance = S.migracion.etapas.length ? Math.round(S.migracion.etapas.reduce(function (a, e) { return a + e.avance; }, 0) / S.migracion.etapas.length) : 0;
    titulo("1. Panel de resumen del proyecto");
    tabla(["Indicador", "Valor"], [
      ["Activos en inventario", S.activos.length],
      ["Riesgos identificados", S.riesgos.length],
      ["Riesgos bajos / medios / altos / críticos", niv["Bajo"] + " / " + niv["Medio"] + " / " + niv["Alto"] + " / " + niv["Crítico"]],
      ["Avance de la migración", avance + " %"],
      ["Riesgos residuales sobre el criterio", S.riesgos.filter(function (r) { return RR(r) > umbral(); }).length]
    ], { columnStyles: { 0: { cellWidth: 110 } } });

    // 2 Alcance
    titulo("2. Alcance del SGSI y criterio de aceptación del riesgo");
    parrafo(S.alcance.sgsi);
    parrafo("Objetivos de la migración:"); S.alcance.objetivos_migracion.forEach(function (o) { parrafo("• " + o); });
    parrafo("Exclusiones:"); S.alcance.exclusiones.forEach(function (o) { parrafo("• " + o); });
    parrafo("Criterio de aceptación: " + S.alcance.criterio_aceptacion.descripcion);

    // 3 Inventario
    titulo("3. Inventario de activos on premise");
    tabla(["ID", "Activo", "Zona", "IP", "Servicio", "Clasif.", "Responsable"],
      S.activos.map(function (a) { return [a.id, a.nombre, a.zona, a.ip, a.servicio, a.clasificacion, a.responsable]; }));

    // 4 Amenazas
    titulo("4. Amenazas, vulnerabilidades y evidencias");
    tabla(["ID", "Activo", "Amenaza", "Vulnerabilidad", "Evidencia"],
      S.hallazgos.map(function (h) { var a = byId(S.activos, h.activo); return [h.id, a ? a.nombre : h.activo, h.amenaza, h.vulnerabilidad, h.evidencia]; }));

    // 5 Matriz
    titulo("5. Matriz de riesgo inherente");
    parrafo("R = P × I. Bajo 1–5 · Medio 6–9 · Alto 10–16 · Crítico 17–25.");
    var hm = [];
    for (var p = 5; p >= 1; p--) {
      var fila = [String(p)];
      for (var q = 1; q <= 5; q++) {
        fila.push(S.riesgos.filter(function (r) { return r.P === p && r.I === q; }).map(function (r) { return r.id; }).join("\n"));
      }
      hm.push(fila);
    }
    tabla(["P \\ I", "1", "2", "3", "4", "5"], hm, {
      columnStyles: { 0: { cellWidth: 14, fontStyle: "bold" } },
      styles: { fontSize: 7, cellPadding: 2, halign: "center", valign: "middle", minCellHeight: 14 },
      didParseCell: function (d) {
        if (d.section === "body" && d.column.index > 0) {
          var pv = 6 - d.row.index, iv = d.column.index;
          d.cell.styles.fillColor = FILL[nivel(pv * iv)];
        }
      }
    });
    tabla(["ID", "Descripción", "P", "I", "R", "Nivel", "Fuentes (P / I)"],
      riesgosOrdenados().map(function (r) {
        return [r.id, r.descripcion, r.P, r.I, R(r), nivel(R(r)), (r.fuente_P || "—") + " / " + (r.fuente_I || "—")];
      }), { styles: { fontSize: 7, cellPadding: 1.4 } });

    // 6 Tratamiento
    titulo("6. Plan de tratamiento con controles ISO/IEC 27001:2022");
    tabla(["Prioridad", "Riesgo", "Nivel", "Opción", "Control", "Responsable"],
      riesgosOrdenados().map(function (r) {
        var t = r.tratamiento || {};
        return [t.prioridad, r.id, nivel(R(r)), t.opcion, ctrl(t.control), t.responsable];
      }), { styles: { fontSize: 7, cellPadding: 1.4 } });

    // 7 Migración
    titulo("7. Plan de migración, arquitectura AWS, responsabilidad compartida y evidencias");
    parrafo(S.migracion.arquitectura);
    tabla(["Componente", "AWS", "Grupo"], S.migracion.responsabilidad_compartida.map(function (x) { return [x.componente, x.aws, x.grupo]; }));
    tabla(["Etapa", "Nombre", "Estado", "Avance", "Detalle"],
      S.migracion.etapas.map(function (e) { return [e.id, e.nombre, e.estado, e.avance + " %", e.detalle]; }), { styles: { fontSize: 7, cellPadding: 1.4 } });
    tabla(["ID", "Etapa", "Tipo", "Descripción"],
      S.migracion.evidencias.map(function (x) { return [x.id, x.etapa, x.tipo, x.descripcion]; }), { styles: { fontSize: 7, cellPadding: 1.4 } });

    // 8 Verificación
    titulo("8. Verificación: resultados de pruebas y riesgo residual");
    tabla(["ID", "Prueba", "Método", "Resultado", "Evidencia"],
      S.verificacion.pruebas.map(function (p) { return [p.id, p.nombre, p.metodo, p.resultado, p.evidencia]; }), { styles: { fontSize: 7, cellPadding: 1.4 } });
    tabla(["Riesgo", "R inherente", "R residual", "Criterio (R <= " + umbral() + ")"],
      riesgosOrdenados().map(function (r) {
        return [r.id, R(r), RR(r), RR(r) <= umbral() ? "Cumple" : "Requiere nuevo tratamiento"];
      }));

    // 9 Política
    titulo("9. Política de seguridad de la información y políticas específicas");
    var g = S.politica.general;
    parrafo("Objetivo: " + g.objetivo);
    parrafo("Alcance: " + g.alcance);
    parrafo("Marco normativo: " + g.marco_normativo.join("; "));
    parrafo("Lineamientos generales:"); g.lineamientos.forEach(function (l) { parrafo("• " + l); });
    tabla(["Rol", "Responsabilidad"], g.roles.map(function (x) { return [x.rol, x.responsabilidad]; }));
    parrafo("Sanciones: " + g.sanciones + "   Ciclo de revisión: " + g.ciclo_revision);
    S.politica.especificas.forEach(function (e) {
      titulo(e.id + " · Política " + e.ambito);
      parrafo("Objetivo: " + e.objetivo);
      parrafo("Riesgos mitigados: " + e.riesgos.join(", ") + "   Controles ISO: " + e.control_iso.join(", "));
      e.lineamientos.forEach(function (l) { parrafo("• " + l); });
    });

    // Pie de página
    var n = doc.getNumberOfPages();
    for (var i = 1; i <= n; i++) {
      doc.setPage(i); doc.setFontSize(8); doc.setTextColor(120);
      doc.text("darsr-grupo14 · TecnoNorte · Página " + i + " de " + n, M, 290);
    }
    doc.save("documento-tecnico-grupo14.pdf");
    toast("PDF generado");
  }

  // ---------- arranque ----------
  function render() {
    var v = (location.hash || "#panel").slice(1);
    document.querySelectorAll("nav a").forEach(function (a) {
      a.classList.toggle("on", a.getAttribute("href") === "#" + v);
    });
    var main = $("#main");
    if (!S) {
      main.innerHTML = '<h2>Sin datos cargados</h2><p class="sub">No se pudo leer data/proyecto-grupo14.json. Puedes importar el JSON desde la sección Datos.</p>';
      if (v !== "datos") { location.hash = "#datos"; return; }
      main.innerHTML = VIEWS.datos();
      return;
    }
    var fn = VIEWS[v] || VIEWS.panel;
    main.innerHTML = fn();
  }

  function init() {
    var stored = null;
    try { stored = localStorage.getItem(KEY); } catch (e) { stored = null; }
    if (stored) {
      try { S = JSON.parse(stored); } catch (e) { S = null; }
    }
    window.addEventListener("hashchange", render);
    if (S) { render(); return; }
    cargarSeed().then(function (d) { S = d; save(false); render(); })
      .catch(function () { S = null; render(); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
