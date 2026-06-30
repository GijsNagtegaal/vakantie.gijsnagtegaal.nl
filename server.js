const express = require('express');
const { Liquid } = require('liquidjs');
const path = require('path');

const app = express();
const engine = new Liquid();

app.engine('liquid', engine.express());
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'liquid');

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// Homepage Route
app.get('/', (req, res) => {
    res.render('index', { title: 'PACKR | Jouw Premium Paklijst' });
});

// API Route voor het genereren van de checklist
app.post('/api/generate-checklist', async (req, res) => {
    const { destination, camping_type, transport, kinderen, weer, strand, laundry, days } = req.body;
    
    // Jouw Directus API
    const DIRECTUS_API_URL = 'https://api.gijsnagtegaal.nl/items/vakantie';

    try {
        const response = await fetch(`${DIRECTUS_API_URL}?limit=-1`);
        if (!response.ok) throw new Error(`Directus API error`);
        
        const jsonResult = await response.json();
        const rawItems = jsonResult.data || [];
        
        const groupedChecklist = {};
        const userDest = destination ? destination.toLowerCase().trim() : '';

        rawItems.forEach(row => {
            // --- 1. DE FILTERS ---
            if (row.Bestemming && row.Bestemming !== 'all') {
                const allowed = row.Bestemming.toLowerCase().split(','); 
                if (!allowed.some(c => userDest.includes(c.trim()))) return;
            }
            if (row.Kampeer_Type && row.Kampeer_Type !== 'all' && !row.Kampeer_Type.includes(camping_type)) return;
            if (row.Vervoer && row.Vervoer !== 'all' && !row.Vervoer.includes(transport)) return;
            if (row.Kinderen === 'ja' && kinderen === 'nee') return;
            if (row.Strand === 'ja' && strand === 'nee') return;
            if (row.Weer === 'zonnig' && weer === 'regen') return;
            if (row.Weer === 'regen' && weer === 'zonnig') return;

            // Categorie aanmaken als deze nog niet bestaat
            if (!groupedChecklist[row.Categorie]) {
                groupedChecklist[row.Categorie] = [];
            }

            // --- 2. DE WISKUNDE FORMULE & WAS-LOGICA ---
            let finalAmount = 1;
            const formula = row.Aantal_Formule;

            if (formula) {
                if (formula.includes('{days}')) {
                    const parsedDays = parseInt(days) || 1;
                    // Vervang {days} met het echte getal
                    const mathString = formula.replace(/{days}/g, parsedDays);
                    
                    try {
                        // Voer de berekening uit (zoals Math.ceil of Math.min)
                        finalAmount = new Function('return ' + mathString)();
                    } catch (e) {
                        console.error("Formule fout:", mathString);
                        finalAmount = parsedDays; // Fallback
                    }

                    // 💡 WAS-LIMIET: Maximaal 7 stuks als de gebruiker de was doet
                    if (laundry === 'ja' && finalAmount > 7) {
                        finalAmount = 7;
                    }

                } else {
                    finalAmount = parseInt(formula) || 1;
                }
            }

            // Item toevoegen aan de lijst
            groupedChecklist[row.Categorie].push(`${finalAmount}x ${row.Item}`);
        });

        res.json(groupedChecklist);

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Fout bij het genereren.' });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 App draait op http://localhost:${PORT}`);
});