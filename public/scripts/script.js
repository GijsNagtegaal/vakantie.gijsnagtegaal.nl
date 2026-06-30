// ==========================================
// 🧼 1. Slimme Was-Trigger (> 14 dagen)
// ==========================================
const daysInput = document.getElementById('days');
const laundryGroup = document.getElementById('laundry-group');
const laundryInput = document.getElementById('laundry');
const laundryText = laundryGroup.querySelector('.selected-text');

daysInput.addEventListener('input', (e) => {
    const amountOfDays = parseInt(e.target.value) || 0;
    
    if (amountOfDays > 14) {
        laundryGroup.classList.remove('hidden');
    } else {
        laundryGroup.classList.add('hidden');
        laundryInput.value = 'nee'; // Reset naar nee op korte trips
        laundryText.textContent = 'Kies een optie...';
        
        // Reset ook de visuele selectie
        laundryGroup.querySelectorAll('.dropdown-item').forEach(i => i.classList.remove('selected'));
    }
});

// ==========================================
// 🎯 2. Custom Dropdown Logica
// ==========================================
document.querySelectorAll('.custom-dropdown').forEach(dropdown => {
    const trigger = dropdown.querySelector('.dropdown-trigger');
    const items = dropdown.querySelectorAll('.dropdown-item');
    const hiddenInput = dropdown.querySelector('input[type="hidden"]');
    const selectedText = dropdown.querySelector('.selected-text');

    trigger.addEventListener('click', (e) => {
        document.querySelectorAll('.custom-dropdown').forEach(d => {
            if(d !== dropdown) d.classList.remove('active');
        });
        dropdown.classList.toggle('active');
        e.stopPropagation();
    });

    items.forEach(item => {
        item.addEventListener('click', () => {
            items.forEach(i => i.classList.remove('selected'));
            item.classList.add('selected');
            selectedText.textContent = item.textContent;
            hiddenInput.value = item.dataset.value;
            dropdown.classList.remove('active');
        });
    });
});

document.addEventListener('click', () => {
    document.querySelectorAll('.custom-dropdown').forEach(d => d.classList.remove('active'));
});

// ==========================================
// 🚀 3. Formulier Verzenden & Lijst Genereren
// ==========================================
document.getElementById('checklist-form').addEventListener('submit', async function(e) {
    e.preventDefault();

    const dest = document.getElementById('destination').value;
    const camp = document.getElementById('camping_type').value;
    const trans = document.getElementById('transport').value;
    const kids = document.getElementById('kinderen').value;
    const weer = document.getElementById('weer').value;
    const strand = document.getElementById('strand').value;
    const laundry = document.getElementById('laundry').value;
    const days = parseInt(document.getElementById('days').value);
    
    if(!dest || !camp || !trans || !kids || !weer || !strand) {
        alert("Selecteer a.u.b. alle opties in het formulier!");
        return;
    }

    // Bij een geopende was-vraag móét deze beantwoord zijn
    if(days > 14 && laundry === 'nee' && !document.querySelector('#dropdown-laundry .selected')) {
        alert("Geef a.u.b. aan of je daar de was gaat doen!");
        return;
    }

    const submitBtn = document.getElementById('submit-btn');
    const originalContent = submitBtn.innerHTML;
    submitBtn.innerHTML = `<span>Optimaliseren...</span>`;
    submitBtn.disabled = true;

    const formData = {
        destination: dest,
        camping_type: camp,
        transport: trans,
        kinderen: kids,
        weer: weer,
        strand: strand,
        laundry: laundry,
        days: days
    };

    try {
        const response = await fetch('/api/generate-checklist', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(formData)
        });
        
        if (!response.ok) throw new Error('API request failed');
        const groupedCategories = await response.json();

        renderChecklist(groupedCategories);
        updateProgress();

        const resultsDiv = document.getElementById('results');
        resultsDiv.classList.remove('hidden');
        resultsDiv.scrollIntoView({ behavior: 'smooth' });

    } catch (error) {
        console.error("Error:", error);
        alert("Kon de paklijst niet genereren. Controleer de server.");
    } finally {
        submitBtn.innerHTML = originalContent;
        submitBtn.disabled = false;
    }
});

// ==========================================
// ✨ 4. De Peak UX Checkbox Renderer (SVG)
// ==========================================
function renderChecklist(categories) {
    const container = document.getElementById('checklist-container');
    container.innerHTML = ''; 

    if (Object.keys(categories).length === 0) {
        container.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted);">Geen items gevonden.</p>';
        return;
    }

    for (const [categoryName, items] of Object.entries(categories)) {
        const section = document.createElement('div');
        section.className = 'category-card';
        section.innerHTML = `<h3>${categoryName}</h3>`;
        
        items.forEach(itemText => {
            section.appendChild(createCheckboxItem(itemText));
        });
        
        container.appendChild(section);
    }
}

function createCheckboxItem(text) {
    const label = document.createElement('label');
    label.className = 'custom-checkbox-wrapper';
    
    label.innerHTML = `
        <input type="checkbox">
        <div class="checkbox-box">
            <svg viewBox="0 0 14 14">
                <polyline points="2 7 5 10 12 3"></polyline>
            </svg>
        </div>
        <span class="item-text">${text}</span>
    `;

    label.querySelector('input').addEventListener('change', updateProgress);
    return label;
}

// ==========================================
// 📊 5. Circulaire Voortgangsbalk
// ==========================================
function updateProgress() {
    const checkboxes = document.querySelectorAll('.custom-checkbox-wrapper input');
    const checked = document.querySelectorAll('.custom-checkbox-wrapper input:checked');
    
    const totalCount = checkboxes.length;
    const checkedCount = checked.length;
    const percentage = totalCount > 0 ? Math.round((checkedCount / totalCount) * 100) : 0;
    
    const circle = document.getElementById('progress-circle');
    if (circle && circle.r) {
        const radius = circle.r.baseVal.value;
        const circumference = radius * 2 * Math.PI;
        
        circle.style.strokeDasharray = `${circumference} ${circumference}`;
        const offset = circumference - (percentage / 100) * circumference;
        circle.style.strokeDashoffset = offset;
    }
    
    document.getElementById('progress-percentage').textContent = `${percentage}%`;
    document.getElementById('progress-text').textContent = `${checkedCount}/${totalCount} items afgevinkt`;
}

// ==========================================
// ➕ 6. Eigen Items Toevoegen
// ==========================================
document.getElementById('custom-add-form').addEventListener('submit', function(e) {
    e.preventDefault();
    const input = document.getElementById('custom-item-name');
    const text = input.value.trim();
    if (!text) return;

    let customBox = document.getElementById('custom-items-section');
    if (!customBox) {
        customBox = document.createElement('div');
        customBox.id = 'custom-items-section';
        customBox.className = 'category-card';
        customBox.innerHTML = `<h3>✨ Mijn Items</h3>`;
        document.getElementById('checklist-container').appendChild(customBox);
    }

    customBox.appendChild(createCheckboxItem(text));
    input.value = '';
    updateProgress();
});

document.getElementById('print-btn').addEventListener('click', () => window.print());