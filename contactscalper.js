const { chromium } = require("playwright");
const fs = require("fs");

// ✏️ Configura aquí tu búsqueda
const CATEGORIA = "restaurantes";
const CIUDAD = "madrid";
const MAX_PAGINAS = 1;
const MAX_POR_PAGINA = 4; // ✏️ Cambia este número para más o menos resultados

function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function toCSV(rows) {
    const headers = ["Nombre", "Telefono", "Direccion", "Web", "Fecha"];
    const lines = [headers.join(",")];
    for (const row of rows) {
        const values = headers.map(h => `"${(row[h] || "").replace(/"/g, '""')}"`);
        lines.push(values.join(","));
    }
    return lines.join("\n");
}

function buildUrl(pageNum) {
    return `https://www.paginasamarillas.es/search/${CATEGORIA}/all-ma/${CIUDAD}/all-is/${CIUDAD}/all-ba/all-pu/all-nc/all-co/${pageNum}?what=${CATEGORIA}&where=${CIUDAD}&te=${CATEGORIA}&ub=ubicado&qc=false`;
}

async function scrapePage(page, pageNum) {
    const url = buildUrl(pageNum);
    console.log(`\n📄 Página ${pageNum}: ${url}`);
    await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });
    await delay(2000);

    try {
        const cookieBtn = page.locator("#didomi-notice-agree-button");
        if (await cookieBtn.isVisible({ timeout: 3000 })) {
            await cookieBtn.click();
            await delay(1000);
        }
    } catch { }

    // Extraer todo de golpe del DOM en orden exacto
    const results = await page.evaluate((max) => {
        const boxes = Array.from(document.querySelectorAll("div.box"));
        const validos = boxes.filter(box => box.querySelector("[itemprop='name']")?.textContent?.trim());
        return validos.slice(0, max).map(box => ({
            Nombre: box.querySelector("[itemprop='name']")?.textContent?.trim() || "",
            Telefono: box.querySelector("a.phone [itemprop='telephone']")?.textContent?.trim() || "sin teléfono",
            Direccion: box.querySelector("[itemprop='streetAddress']")?.textContent?.trim() || "",
            Web: (box.querySelector("a.web")?.getAttribute("href") || "").split("?")[0],
            Fecha: new Date().toLocaleDateString("es-ES"),
        }));
    }, MAX_POR_PAGINA);

    results.forEach((r, i) => console.log(`  ✅ [${i + 1}] ${r.Nombre} | ${r.Telefono}`));
    return results;
}

async function main() {
    console.log("📒 Contact Scraper - Páginas Amarillas");
    console.log("=======================================");
    console.log(`Buscando: ${CATEGORIA} en ${CIUDAD}`);

    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
        locale: "es-ES",
        timezoneId: "Europe/Madrid",
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    });
    const page = await context.newPage();
    const allResults = [];

    for (let p = 1; p <= MAX_PAGINAS; p++) {
        const results = await scrapePage(page, p);
        allResults.push(...results);
        if (p < MAX_PAGINAS) await delay(2000 + Math.random() * 1000);
    }

    await browser.close();

    const filename = `contactos_${CATEGORIA}_${CIUDAD}_${new Date().toISOString().slice(0, 10)}.csv`;
    fs.writeFileSync(filename, toCSV(allResults), "utf8");

    console.log(`\n✅ Guardado: ${filename}`);
    console.log(`📊 Total contactos: ${allResults.length}`);
}

main();