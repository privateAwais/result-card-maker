# 🎓 Result Card Maker & Student Management Tool

A fast, lightweight, and **100% offline-ready** web application designed for Pakistani schools, academies, colleges, and seminaries (Madaris) to generate professional, print-ready student result cards from Excel sheets in seconds.

---

## 🌟 Key Features

### 1. 📊 Instant Excel-to-Cards Generator
- Upload any `.xlsx` or `.csv` sheet containing student records.
- Multi-sheet support: automatically parses separate sheets for each class (e.g., `Class One`, `Class Two`, `Class Three`).
- Includes an active **Class Filter** dropdown to preview or print cards for a single class or all classes together.

### 2. 🏛️ Official BISE Lahore (Punjab Board) Grading System
- **Grading Scale:**
  - `A+` : 80% and above (Exceptional / نمایاں کامیابی)
  - `A`  : 70% to 79.99% (Excellent / بہترین)
  - `B`  : 60% to 69.99% (Very Good / بہت اچھا)
  - `C`  : 50% to 59.99% (Good / اچھا)
  - `D`  : 40% to 49.99% (Fair / مناسب)
  - `E`  : 33% to 39.99% (Satisfactory / تسلی بخش)
  - `F`  : Below 33% (Fail / فیل)
- **1-Subject Fail Grace Rule:**
  - If a student fails in only 1 subject, they remain overall promoted/passed, but their class position is disabled (`_____`).
  - If failing in 2 or more subjects or overall percentage is below 33%, the student is marked as Fail (Grade F).

### 3. 🌐 Dual Language Support (English & Urdu Hybrid)
- **English Version (LTR):** Standard international format with clean typography.
- **Urdu Hybrid Version (RTL):** 
  - Right-to-Left layout with authentic **Jameel Noori Nastaleeq** and **Noto Nastaliq Urdu** calligraphy.
  - Automatic Urdu subject translations (`English` $\rightarrow$ انگریزی, `Math` $\rightarrow$ ریاضی, `Science` $\rightarrow$ سائنس, `Tarjuma-tul-Quran` $\rightarrow$ ترجمۃ القرآن).
  - Student & Father names remain in English to avoid transliteration spelling errors, while all labels, tables, and signatures render in Urdu.

### 4. 🖨️ A4 Laser Print & PDF Quality
- Strict A4 print styles (`@page { size: A4; margin: 0; }`).
- Ribbon border design matching official Pakistani board examination certificates.
- Built-in canvas image compressor for school logos (prevents memory lag and keeps PDF exports sharp and lightweight).

### 5. 📝 Printable Student Marks Sheet / Award List (`marks_sheet.html`)
- For teachers and schools who do not use computers or Excel.
- A4 landscape printable form with pure white ink-friendly rows and crisp black grid lines.
- Available in both **English (LTR)** and **Urdu (RTL)** versions with 1-click toggle.
- Standard curriculum columns including Tarjuma-tul-Quran and an optional subject column.

### 6. 📢 Marketing Poster & Promotional Assets (`poster.html`)
- High-conversion flyer template for offering result card creation services to schools.
- White-label guarantee: *"100% Your School Branding • 0% Our Branding"*.
- Features trust badges like *"Free 1-Student Sample"* and price callouts (*"Only Rs. 5 per student"*).
- Direct WhatsApp call-to-action button (+92 318 0404959).

---

## 📁 Project Structure

```text
├── index.html              # Main Result Card Maker web app
├── style.css               # Styling, ribbon borders, and A4 print layout
├── app.js                  # Board rules, calculations, Urdu engine, and image compression
├── xlsx-reader.js          # Pure client-side offline Excel file reader
├── marks_sheet.html        # Printable Award List form (English & Urdu)
├── poster.html             # Interactive promotional marketing poster
├── marketing_poster.jpg    # Ultra-HD finalized marketing poster
├── sample_students.xlsx    # Sample student data spreadsheet
└── README.md               # Project documentation
```

---

## 🚀 Getting Started

### Local Setup
No build tools, node packages, or internet required! Simply clone the repo and open `index.html` in any modern web browser:

```bash
git clone https://github.com/privateAwais/result-card-maker.git
cd result-card-maker
open index.html   # On macOS
# or double-click index.html on Windows / Linux
```

### Live Deployment (Vercel)
This repository is 100% static and zero-config ready for Vercel, Netlify, or GitHub Pages.
1. Connect this repo to [Vercel](https://vercel.com).
2. Click **Deploy** (Framework Preset: *Other*).
3. Your live tool is ready instantly.

---

## 📄 License
This project is open-source and free to use for schools, teachers, and educational institutions.
