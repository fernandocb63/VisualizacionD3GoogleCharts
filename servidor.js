const http = require('http');
const fs   = require('fs');
const path = require('path');



const datosBase = [
  { "producto": "Smartphone A", "mes": "Enero",   "ventas": 120, "ingresos": 24000, "precio": 200 },
  { "producto": "Smartphone B", "mes": "Enero",   "ventas": 85,  "ingresos": 17000, "precio": 200 },
  { "producto": "Tablet X",     "mes": "Enero",   "ventas": 60,  "ingresos": 18000, "precio": 300 },
  { "producto": "Smartphone A", "mes": "Febrero", "ventas": 150, "ingresos": 30000, "precio": 200 },
  { "producto": "Smartphone B", "mes": "Febrero", "ventas": 90,  "ingresos": 18000, "precio": 200 },
  { "producto": "Tablet X",     "mes": "Febrero", "ventas": 70,  "ingresos": 21000, "precio": 300 }
];

// Estado mutable que el endpoint /api/actualizar modifica
let datosActuales = JSON.parse(JSON.stringify(datosBase));


function analizarDatos(datos) {
  const productos = [...new Set(datos.map(d => d.producto))];
  const meses     = [...new Set(datos.map(d => d.mes))];

  // Totales acumulados por producto (ambos meses)
  const totales = {};
  productos.forEach(p => {
    const registros = datos.filter(d => d.producto === p);
    totales[p] = {
      ventas:   registros.reduce((s, d) => s + d.ventas, 0),
      ingresos: registros.reduce((s, d) => s + d.ingresos, 0)
    };
  });

  // Producto más vendido y de mayor ingreso
  const masVendido  = Object.entries(totales).sort((a, b) => b[1].ventas   - a[1].ventas)[0];
  const mayorIngreso = Object.entries(totales).sort((a, b) => b[1].ingresos - a[1].ingresos)[0];

  // Precio medio ponderado por producto
  const precioMedio = {};
  productos.forEach(p => {
    const regs = datos.filter(d => d.producto === p);
    precioMedio[p] = regs.reduce((s, d) => s + d.precio, 0) / regs.length;
  });

  // Crecimiento porcentual Enero → Febrero
  const crecimiento = {};
  productos.forEach(p => {
    const enero   = datos.find(d => d.producto === p && d.mes === 'Enero');
    const febrero = datos.find(d => d.producto === p && d.mes === 'Febrero');
    if (enero && febrero) {
      crecimiento[p] = {
        ventas:   (((febrero.ventas   - enero.ventas)   / enero.ventas)   * 100).toFixed(1),
        ingresos: (((febrero.ingresos - enero.ingresos) / enero.ingresos) * 100).toFixed(1)
      };
    }
  });

  // Totales globales
  const totalVentas   = datos.reduce((s, d) => s + d.ventas, 0);
  const totalIngresos = datos.reduce((s, d) => s + d.ingresos, 0);
  const ticketMedio   = (totalIngresos / totalVentas).toFixed(2);

  // Distribución porcentual de ventas por producto
  const distribucion = {};
  productos.forEach(p => {
    distribucion[p] = ((totales[p].ventas / totalVentas) * 100).toFixed(1);
  });

  return { productos, meses, totales, masVendido, mayorIngreso,
           precioMedio, crecimiento, totalVentas, totalIngresos,
           ticketMedio, distribucion };
}

function imprimirAnalisis(datos) {
  const a = analizarDatos(datos);

  console.log('\n╔══════════════════════════════════════════════════╗');
  console.log('║        ANÁLISIS DE VENTAS — RESULTADOS           ║');
  console.log('╚══════════════════════════════════════════════════╝\n');

  console.log('── Totales acumulados (Enero + Febrero) ──────────');
  a.productos.forEach(p => {
    console.log(`  ${p.padEnd(14)} | Ventas: ${String(a.totales[p].ventas).padStart(4)} uds | Ingresos: $${a.totales[p].ingresos.toLocaleString()}`);
  });

  console.log('\n── Crecimiento Enero → Febrero ───────────────────');
  a.productos.forEach(p => {
    const flecha = v => Number(v) >= 0 ? `▲ +${v}%` : `▼ ${v}%`;
    console.log(`  ${p.padEnd(14)} | Ventas: ${flecha(a.crecimiento[p].ventas).padEnd(10)} | Ingresos: ${flecha(a.crecimiento[p].ingresos)}`);
  });

  console.log('\n── Distribución de ventas (% del total) ──────────');
  a.productos.forEach(p => {
    const barra = '█'.repeat(Math.round(a.distribucion[p] / 2));
    console.log(`  ${p.padEnd(14)} | ${barra.padEnd(25)} ${a.distribucion[p]}%`);
  });

  console.log('\n── Métricas globales ─────────────────────────────');
  console.log(`  Total de ventas:       ${a.totalVentas} unidades`);
  console.log(`  Total de ingresos:     $${Number(a.totalIngresos).toLocaleString()}`);
  console.log(`  Ticket medio global:   $${a.ticketMedio} por unidad`);
  console.log(`  Producto más vendido:  ${a.masVendido[0]} (${a.masVendido[1].ventas} uds)`);
  console.log(`  Mayor ingreso total:   ${a.mayorIngreso[0]} ($${a.mayorIngreso[1].ingresos.toLocaleString()})`);

  console.log('\n── Precio medio por producto ─────────────────────');
  a.productos.forEach(p => {
    console.log(`  ${p.padEnd(14)} | $${a.precioMedio[p]}`);
  });

  console.log('\n══════════════════════════════════════════════════\n');
}

// Ejecutar análisis al iniciar
imprimirAnalisis(datosBase);


function generarDatosActualizados() {
  const variacion = () => 0.85 + Math.random() * 0.30; // entre 0.85 y 1.15
  return datosBase.map(d => ({
    ...d,
    ventas:   Math.round(d.ventas   * variacion()),
    ingresos: Math.round(d.ingresos * variacion()),
    precio:   Math.round(d.precio   * (0.95 + Math.random() * 0.10))
  }));
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'text/javascript',
  '.json': 'application/json',
  '.css':  'text/css'
};

const server = http.createServer((req, res) => {
  const headers = { 'Access-Control-Allow-Origin': '*' };

  // --- API: devuelve los datos actuales ---
  if (req.url === '/api/datos') {
    res.writeHead(200, { ...headers, 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(datosActuales));
  }

  // --- API: genera y devuelve datos actualizados ---
  if (req.url === '/api/actualizar') {
    datosActuales = generarDatosActualizados();
    console.log(`[${new Date().toLocaleTimeString()}] Dashboard actualizado`);
    imprimirAnalisis(datosActuales);
    res.writeHead(200, { ...headers, 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(datosActuales));
  }

  // --- Archivos estáticos (HTML, JSON, etc.) ---
  const urlLimpia = req.url === '/' ? '/dashboard.html' : req.url;
  const filePath  = path.join(__dirname, urlLimpia);
  const ext       = path.extname(filePath);

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, headers);
      return res.end('Archivo no encontrado');
    }
    res.writeHead(200, { ...headers, 'Content-Type': MIME[ext] || 'text/plain' });
    res.end(data);
  });
});

const PUERTO = 3000;
server.listen(PUERTO, () => {
  console.log(`Servidor iniciado → http://localhost:${PUERTO}`);
  console.log(`API datos        → http://localhost:${PUERTO}/api/datos`);
  console.log(`API actualizar   → http://localhost:${PUERTO}/api/actualizar\n`);
});
