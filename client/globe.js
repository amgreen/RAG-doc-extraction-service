// Canvas animation. The only application dependency is the document count.
function startGlobe(getDocumentCount) {
    const toneCanvas = document.getElementById('tone');
    const globeCanvas = document.getElementById('globe');
    const tone = toneCanvas.getContext('2d');
    const globe = globeCanvas.getContext('2d');
    const mouse = { x: -1000, y: -1000 };
    // Read theme values once on startup; refresh after editing styles.css.
    const theme = getComputedStyle(document.documentElement);
    const color = name => theme.getPropertyValue(name).trim();
    const opacity = name => Number(color(name));
    let palette = readPalette();

    function readPalette() {
        const theme = getComputedStyle(document.documentElement);
        const color = name => theme.getPropertyValue(name).trim();
        const opacity = name => Number(color(name));

        return {
            halftone: color('--halftone'),
            globe: color('--globe'),
            document: color('--document'),
            halftoneOpacity: opacity('--halftone-opacity'),
            halftoneHoverOpacity: opacity('--halftone-hover-opacity'),
            globeOpacity: opacity('--globe-opacity'),
            documentOpacity: opacity('--document-opacity')
        };
    }
    window.addEventListener('themechange', () => {
        palette = readPalette();
    });

    const DOCUMENT_WIDTH = 8;
    const DOCUMENT_HEIGHT = 9;
    const TAU = Math.PI * 2;
    let width, height;

    function updateGlobePalette() {
        theme = getComputedStyle(document.documentElement);
        color = name => theme.getPropertyValue(name).trim();
        opacity = name => Number(color(name));
        palette = {
            halftone: color('--halftone'),
            globe: color('--globe'),
            document: color('--document'),
            halftoneOpacity: opacity('--halftone-opacity'),
            halftoneHoverOpacity: opacity('--halftone-hover-opacity'),
            globeOpacity: opacity('--globe-opacity'),
            documentOpacity: opacity('--document-opacity')
        };
    }

    function resize() {
        width = innerWidth;
        height = innerHeight;
        const scale = Math.min(devicePixelRatio || 1, 2);
        for (const canvas of [toneCanvas, globeCanvas]) {
            canvas.width = width * scale;
            canvas.height = height * scale;
            canvas.getContext('2d').setTransform(scale, 0, 0, scale, 0, 0);
        }
    }

    function drawHalftone() {
        tone.clearRect(0, 0, width, height);
        for (let y = 0; y < height; y += 9) {
            for (let x = 0; x < width; x += 9) {
                const intensity = Math.max(0, 1 - Math.hypot(x - mouse.x, y - mouse.y) / 220);
                tone.fillStyle = palette.halftone;
                tone.globalAlpha = palette.halftoneOpacity + palette.halftoneHoverOpacity * intensity ** 2;
                tone.beginPath();
                tone.arc(x, y, 0.65 + 1.15 * intensity, 0, TAU);
                tone.fill();
            }
        }
    }

    function drawGlobe(time) {
        globe.clearRect(0, 0, width, height);
        const radius = Math.min(width * 0.29, height * 0.34, 310);
        const centerX = width / 2;
        const centerY = height * 0.53 + Math.sin(time * 0.8) * 7;
        const rotation = time * 0.12;
        const tilt = 0.24;
        function project(x, y, z) {
            const rotatedX = x * Math.cos(rotation) + z * Math.sin(rotation);
            const rotatedZ = -x * Math.sin(rotation) + z * Math.cos(rotation);
            const tiltedY = y * Math.cos(tilt) - rotatedZ * Math.sin(tilt);
            const depth = y * Math.sin(tilt) + rotatedZ * Math.cos(tilt);
            const perspective = 3.8 / (3.8 - depth);
            return [centerX + rotatedX * radius * perspective, centerY + tiltedY * radius * perspective, depth];
        }
        function drawLine(pointAtAngle) {
            globe.beginPath();
            for (let step = 0; step <= 100; step++) {
                const [x, y] = project(...pointAtAngle(step / 100 * TAU));
                if (step === 0) globe.moveTo(x, y);
                else globe.lineTo(x, y);
            }
            globe.stroke();
        }
        globe.strokeStyle = palette.globe;
        globe.globalAlpha = palette.globeOpacity;
        globe.lineWidth = 0.8;
        // Latitude and longitude rings.
        for (let i = 1; i < 12; i++) {
            const latitude = i * Math.PI / 12;
            drawLine(angle => [Math.sin(latitude) * Math.cos(angle), Math.cos(latitude), Math.sin(latitude) * Math.sin(angle)]);
        }
        for (let i = 0; i < 12; i++) {
            const longitude = i * Math.PI / 12;
            drawLine(angle => [Math.cos(longitude) * Math.sin(angle), Math.cos(angle), Math.sin(longitude) * Math.sin(angle)]);
        }
        // One orbiting rectangle per uploaded document.
        for (let i = 0; i < getDocumentCount(); i++) {
            const orbitPlane = i * 2.39996;
            const phase = time * (0.35 + i % 5 * 0.04) + i;
            const orbitRadius = 0.35 + (i % 7) * 0.075;
            const [x, y] = project(orbitRadius * Math.cos(phase) * Math.cos(orbitPlane), orbitRadius * Math.sin(phase), orbitRadius * Math.cos(phase) * Math.sin(orbitPlane));
            globe.save();
            globe.fillStyle = palette.document;
            globe.globalAlpha = palette.documentOpacity;
            globe.translate(x, y);
            globe.rotate(phase * 0.3);
            globe.fillRect(-DOCUMENT_WIDTH / 2, -DOCUMENT_HEIGHT / 2, DOCUMENT_WIDTH, DOCUMENT_HEIGHT);
            globe.restore();
        }
    }

    function draw(milliseconds) {
        drawHalftone();
        drawGlobe(milliseconds / 1000);
        requestAnimationFrame(draw);
    }
    addEventListener('pointermove', event => { mouse.x = event.clientX; mouse.y = event.clientY; });
    document.addEventListener('pointerleave', () => { mouse.x = -1000; mouse.y = -1000; });
    addEventListener('resize', resize);
    resize();
    requestAnimationFrame(draw);
}
startGlobe(() => state.docs.length);
