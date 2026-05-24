# 🌟 AuraStudy - Multimodal Smart AI Study Hub

AuraStudy is a premium, client-side Single-Page Application (SPA) designed to revolutionize the way students digest learning materials. By simply uploading a **textbook page (PDF)** or taking a **photo of handwritten notes (JPEG/PNG)**, the application leverages state-of-the-art **Multimodal Large Language Models (Gemini Flash)** to analyze, simplify, and generate interactive active-recall study aids.

---

## ✨ Features

1. **📖 Simplified Study Guides:** Automatically transcribes and reorganizes complex paragraphs or handwriting into high-scannability guides using simple analogies.
2. **🃏 3D Active-Recall Flashcards:** Generates custom flashcards with beautiful 3D Y-axis flip transitions.
3. **✍️ Interactive Knowledge Quizzes:** A 5-question multiple-choice check with detailed immediate explanatory feedback and scoreboards.
4. **💬 Document-Specific AI Tutor Chat:** A custom tutoring chat interface that acts as an expert on the uploaded lesson.

---

## 🛠️ Architecture & Technologies

* **Core Structure:** Semantic HTML5 & ES6 Javascript modules.
* **Styling Design:** Pure Vanilla CSS with responsive CSS Grid/Flexbox layouts, glassmorphism UI card tokens (`backdrop-filter`), smooth color transitions, and 3D card flips.
* **Multimodal Core:** Google Gemini API Integration (`gemini-2.0-flash` or `gemini-1.5-flash`). Documents and photos are uploaded directly from the client side as standard `inlineData` Base64 packages.
* **Serverless Client:** Zero databases or complex server installations required. Configuration settings are persisted in the browser's secure `localStorage`.

---

## 🚀 Getting Started

### 1. Get a Gemini API Key
To run the AI analysis features, you will need a Google Gemini API Key.
1. Go to the **[Google AI Studio Dashboard](https://aistudio.google.com/)**.
2. Click **Create API Key**.
3. Copy the generated key. It is completely **free**!

### 2. Launching the Web App
Because AuraStudy is designed as a modular SPA using ES6 Javascript imports, opening the `index.html` file *directly* in your browser as a file protocol (`file:///...`) will trigger browser CORS security blocks. 

To run it, you should launch a small static file server in the project directory.

#### Option A: Using Node.js (Recommended)
1. Open your terminal in the `smart-study-app` folder.
2. Start a static server instantly by running:
   ```bash
   npx http-server ./
   ```
3. Open the provided URL (usually `http://127.0.0.1:8080`) in your browser.

#### Option B: VS Code Live Server Extension
1. Open the `smart-study-app` folder in VS Code.
2. Click the **"Go Live"** button in the bottom status bar (requires the "Live Server" extension).
3. The app will open automatically in your browser.

---

## 🔒 Security & Data Privacy
* Your API Key is stored strictly inside **your browser's local storage** and is sent directly to Google's official API endpoints. No intermediary backend servers are used.
* Uploaded files are converted to Base64 in memory and transmitted securely to Google.
