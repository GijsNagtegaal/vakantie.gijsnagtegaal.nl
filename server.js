const express = require('express');
const { Liquid } = require('liquidjs');
const path = require('path');

const app = express();
const engine = new Liquid();

// Liquid Template Engine instellen
app.engine('liquid', engine.express());
app.set('views', path.resolve(__dirname, 'views'));
app.set('view engine', 'liquid');

// Statische bestanden (CSS/JS) en JSON parsing activeren
app.use(express.static('public'));
app.use(express.json());

// 1. Homepage Route (Toont je invulformulier)
app.get('/', (req, res) => {
    res.render('index', { title: 'Vakantie Checklist Generator' });
});

// 2. Dynamische Checklist Generator Route
app.post('/api/generate-checklist', async (req, res) => {
    const { destination, camping_type, transport, days } = req.body;
    
    // Jouw live Directus API endpoint
    const DIRECTUS_API_URL = 'https://api.gijsnagtegaal.nl/items/vakantie';

    // Directus filter bouwen op basis van Kampeer_Type en Vervoer
    const filterQuery = {
        _and: [
            {
                _or: [
                    { Kampeer_Type: { _eq: "all" } },
                    { Kampeer_Type: { _contains: camping_type } }
                ]
            },
            {
                _or: [
                    { Vervoer: { _eq: "all" } },
                    { Vervoer: { _contains: transport } }
                ]
            }
        ]
    };

    const filterString = encodeURIComponent(JSON.stringify(filterQuery));
    const fullUrl = `${DIRECTUS_API_URL}?limit=-1&filter=${filterString}`;

    try {
        // Data ophalen uit jouw Directus API
        const response = await fetch(fullUrl);
        if (!response.ok) {
            throw new Error(`Directus API error: ${response.statusText}`);
        }
        
        const jsonResult = await response.json();
        const rawItems = jsonResult.data || [];
        
        const groupedChecklist = {};
        const userDest = destination ? destination.toLowerCase().trim() : '';

        // Loop door alle opgehaalde database-items heen voor de laatste logica
        rawItems.forEach(row => {
            
            // 🗺️ BESTEMMING FILTER (Geavanceerde matching in JS)
            if (row.Bestemming && row.Bestemming !== 'all') {
                const allowedCountries = row.Bestemming.toLowerCase().split(','); // Bijv. ['frankrijk', 'spanje']
                // Controleer of de ingevulde bestemming het land bevat (bijv. "Ik ga naar Spanje" matcht "spanje")
                const isMatch = allowedCountries.some(country => userDest.includes(country.trim()));
                if (!isMatch) return; // Skip dit item als de bestemming niet matcht
            }

            // Maak de categorie aan in het object als deze nog niet bestaat
            if (!groupedChecklist[row.Categorie]) {
                groupedChecklist[row.Categorie] = [];
            }

            // 🧮 FORMULE PARSER (Veilig berekenen van kledinghoeveelheden)
            let finalAmount = 1;
            const formula = row.Aantal_Formule;

            if (formula) {
                if (formula.includes('{days}')) {
                    const parsedDays = parseInt(days) || 1;
                    if (formula.includes('+')) {
                        // Parsed "{days}+2" -> aantal dagen + 2
                        const modifier = parseInt(formula.split('+')[1]) || 0;
                        finalAmount = parsedDays + modifier;
                    } else {
                        // Parsed "{days}" -> aantal dagen
                        finalAmount = parsedDays;
                    }
                } else {
                    // Gewoon een vast getal (bijv. "1" of "2")
                    finalAmount = parseInt(formula) || 1;
                }
            }

            // Voeg het schone item toe aan de juiste categorie (bijv. "16x Onderbroeken")
            groupedChecklist[row.Categorie].push(`${finalAmount}x ${row.Item}`);
        });

        // Stuur de netjes gegroepeerde en berekende lijst terug naar de frontend
        res.json(groupedChecklist);

    } catch (error) {
        console.error("Fout bij het genereren van de checklist:", error);
        res.status(500).json({ error: 'Kon de checklist niet genereren door een serverfout.' });
    }
});

// Server starten
const PORT = process.env.PORT || 8000;
app.listen(PORT, () => {
    console.log(`🚀 Checklist app draait live op http://localhost:${PORT}`);
});