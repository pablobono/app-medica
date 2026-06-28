const express = require('express');
const fs = require('fs');
const path = require('path');
const PdfPrinter = require('pdfmake');

const app = express();
app.use(express.json());
app.use(express.static(__dirname));

const fonts = {
    Roboto: {
        normal: 'Helvetica',
        bold: 'Helvetica-Bold',
        italics: 'Helvetica-Oblique',
        bolditalics: 'Helvetica-BoldOblique'
    }
};
const printer = new PdfPrinter(fonts);

// Rutas para enviar las listas a la pantalla web
app.get('/api/obras-sociales', (req, res) => {
    const datos = fs.readFileSync(path.join(__dirname, 'obras_sociales.json'));
    res.json(JSON.parse(datos));
});

app.get('/api/analisis', (req, res) => {
    const datos = fs.readFileSync(path.join(__dirname, 'analisis.json'));
    res.json(JSON.parse(datos));
});

// Procesar y generar el PDF profesional
app.post('/guardar-pedido', (req, res) => {
    const { paciente, dni, obraSocial, afiliado, analisis, fecha } = req.body;
    
    // Convertir fecha de AAAA-MM-DD a DD/MM/AAAA
    const [anio, mes, dia] = fecha.split('-');
    const fechaFormateada = `${dia}/${mes}/${anio}`;
    const fechaParaNombre = `${dia}-${mes}-${anio}`;

    // Preparar el Logo si existe
    let contenidoPDF = [];
    const rutaLogo = path.join(__dirname, 'logo.png');
    
    if (fs.existsSync(rutaLogo)) {
        // Convierte la imagen a base64 para que pdfmake pueda leerla
        const logoBase64 = fs.readFileSync(rutaLogo).toString('base64');
        contenidoPDF.push({ image: `data:image/png;base64,${logoBase64}`, width: 120, margin: [0, 0, 0, 15] });
    }

    // Estructura del diseño del RP médico
    contenidoPDF.push(
        { text: 'SOLICITUD DE ANÁLISIS CLÍNICOS', style: 'header', alignment: 'center', margin: [0, 0, 0, 20] },
        { text: `Fecha: ${fechaFormateada}`, alignment: 'right', margin: [0, 0, 0, 20], bold: true },
        {
            style: 'tablaDatos',
            table: {
                widths: ['*', '*'],
                body: [
                    [{ text: `Paciente: ${paciente}`, bold: true }, `DNI: ${dni}`],
                    [`Obra Social: ${obraSocial}`, `N° Afiliado: ${afiliado || 'N/C'}`]
                ]
            },
            layout: {
                hLineWidth: function() { return 0.5; },
                vLineWidth: function() { return 0; },
                hLineColor: function() { return '#cccccc'; }
            }
        },
        { text: 'Prescripción:', style: 'subHeader', margin: [0, 20, 0, 10] },
        {
            ul: analisis.map(item => ({ text: item, fontSize: 12, margin: [0, 5, 0, 5] }))
        },
        // Tu firma médica e institución armada de forma elegante abajo a la derecha
        {
            text: [
                { text: '\n\n\n\n\n___________________________\n', alignment: 'right' },
                { text: 'Dr. Pablo Bono\n', bold: true },
                { text: 'Especialista en Cirugía General - Cáncer de Piel\n', italic: true },
                { text: 'Coach Ontológico\n' },
                { text: 'M.P. 4842', bold: true }
            ],
            alignment: 'right',
            fontSize: 10,
            margin: [0, 40, 10, 0]
        }
    );

    const docDefinition = {
        content: contenidoPDF,
        styles: {
            header: { fontSize: 16, bold: true, color: '#1a3a5f' },
            subHeader: { fontSize: 13, bold: true, color: '#1a3a5f' },
            tablaDatos: { margin: [0, 5, 0, 15], fontSize: 11, padding: 8 }
        }
    };

    const pdfDoc = printer.createPdfKitDocument(docDefinition);
    const nombrePacienteLimpio = paciente.trim().replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '');
    const nombreArchivo = `${nombrePacienteLimpio}_${fechaParaNombre}.pdf`;
    const rutaDestino = path.join(__dirname, 'pedidos_guardados', nombreArchivo);
    
    const stream = fs.createWriteStream(rutaDestino);
    pdfDoc.pipe(stream);
    pdfDoc.end();

    stream.on('finish', () => {
        res.json({ success: true });
    });
});

// Configuración flexible del puerto para servidores en la nube (Render) o Localhost
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Servidor corriendo en el puerto ${PORT}`);
});