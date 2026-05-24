import React, { useState, useEffect, useRef } from 'react';
// Lucide icons are standard in v0.dev. We can also use standard SVG shapes if any are missing.
import { 
  GraduationCap, 
  Key, 
  Sun, 
  Moon, 
  CloudLightning, 
  Plus, 
  X, 
  AlignLeft, 
  Clone, 
  ClipboardCheck, 
  MessageSquare, 
  Upload, 
  FileText, 
  BookOpen, 
  Lightbulb, 
  Star, 
  Send, 
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Lock
} from 'lucide-react';

export default function AuraStudy() {
  // ==========================================================================
  // App States
  // ==========================================================================
  const [theme, setTheme] = useState('dark');
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('gemini-2.0-flash');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('summary');
  
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [documentData, setDocumentData] = useState(null);
  
  // Flashcards state
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  
  // Quiz state
  const [quizScore, setQuizScore] = useState(0);
  const [quizQuestionIndex, setQuizQuestionIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [quizComplete, setQuizComplete] = useState(false);
  
  // Chat state
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState([]);
  const [chatLoading, setChatLoading] = useState(false);
  
  const chatWindowRef = useRef(null);

  // Load configuration from local storage on mount
  useEffect(() => {
    const savedKey = localStorage.getItem('aurastudy_api_key') || '';
    const savedModel = localStorage.getItem('aurastudy_model') || 'gemini-2.0-flash';
    setApiKey(savedKey);
    setModel(savedModel);
  }, []);

  // Scroll chat window to bottom on new messages
  useEffect(() => {
    if (chatWindowRef.current) {
      chatWindowRef.current.scrollTop = chatWindowRef.current.scrollHeight;
    }
  }, [chatHistory, chatLoading]);

  // Handle light/dark body class toggling
  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // ==========================================================================
  // Utility Handlers
  // ==========================================================================
  const toggleTheme = () => setTheme(prev => prev === 'dark' ? 'light' : 'dark');

  const saveSettings = (key, selectedModel) => {
    setApiKey(key);
    setModel(selectedModel);
    localStorage.setItem('aurastudy_api_key', key);
    localStorage.setItem('aurastudy_model', selectedModel);
    setIsSettingsOpen(false);
  };

  const clearWorkspace = () => {
    setFile(null);
    setDocumentData(null);
    setCardIndex(0);
    setIsFlipped(false);
    setQuizScore(0);
    setQuizQuestionIndex(0);
    setSelectedOption(null);
    setQuizComplete(false);
    setChatHistory([]);
    setActiveTab('summary');
  };

  // Convert uploaded file to base64
  const fileToBase64 = (fileObj) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(fileObj);
      reader.onload = () => resolve({
        base64: reader.result.split(',')[1],
        mimeType: fileObj.type
      });
      reader.onerror = error => reject(error);
    });
  };

  // ==========================================================================
  // API Integration (Gemini Multimodal)
  // ==========================================================================
  const handleUpload = async (e) => {
    const uploadedFile = e.target.files[0] || e.dataTransfer?.files?.[0];
    if (!uploadedFile) return;

    if (!apiKey) {
      alert('API Key Missing! Please configure your Gemini API Key in the settings modal first.');
      setIsSettingsOpen(true);
      return;
    }

    const validTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg'];
    if (!validTypes.includes(uploadedFile.type)) {
      alert('Unsupported file type. Please upload a PDF, PNG, or JPEG.');
      return;
    }

    if (uploadedFile.size > 100 * 1024 * 1024) {
      alert('File exceeds the 100MB limit.');
      return;
    }

    setFile(uploadedFile);
    setLoading(true);
    setStatusText(`Analyzing ${uploadedFile.name}...`);

    try {
      const base64Data = await fileToBase64(uploadedFile);
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

      const systemPrompt = `
        You are an elite academic tutor. Analyze this study material.
        Extract a simplified summary with headers, 5 key takeaways, 5-8 vocabulary terms, 8-10 flashcards, and a 5-question multiple-choice quiz.
        You MUST return your response strictly matching this JSON schema:
        {
          "summary": "String",
          "keyTakeaways": ["String"],
          "vocabulary": [{"word": "String", "definition": "String"}],
          "flashcards": [{"question": "String", "answer": "String"}],
          "quiz": [{"question": "String", "options": ["String"], "correctOptionIndex": 0, "explanation": "String"}]
        }
      `;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: systemPrompt },
              { inlineData: { mimeType: base64Data.mimeType, data: base64Data.base64 } }
            ]
          }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2
          }
        })
      });

      if (!response.ok) {
        const errorDetails = await response.json().catch(() => ({}));
        throw new Error(errorDetails.error?.message || `API Error (${response.status})`);
      }

      const resJson = await response.json();
      const rawText = resJson.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) throw new Error("Empty response generated by AI.");

      const extractedStudyGuide = JSON.parse(rawText);
      setDocumentData(extractedStudyGuide);
      setActiveTab('summary');
    } catch (err) {
      console.error(err);
      alert(`Error: ${err.message}. Ensure your API key is correct.`);
      setFile(null);
    } finally {
      setLoading(false);
    }
  };

  const handleChatSubmit = async (e) => {
    e.preventDefault();
    if (!chatInput.trim() || chatLoading) return;

    const userMsgText = chatInput.trim();
    setChatInput('');
    setChatHistory(prev => [...prev, { role: 'user', text: userMsgText }]);
    setChatLoading(true);

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const systemContext = `
        You are AuraStudy AI, a brilliant personal academic tutor. 
        Context extracted from study material:
        Summary: ${documentContextString()}
        
        Answer the student's question concisely using bolding and clear markdown spacing. Stay focused on the document lessons.
      `;

      const contentsPayload = [
        { role: "user", parts: [{ text: systemContext }] },
        ...chatHistory.map(msg => ({
          role: msg.role === 'user' ? 'user' : 'model',
          parts: [{ text: msg.text }]
        })),
        { role: "user", parts: [{ text: userMsgText }] }
      ];

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: contentsPayload,
          generationConfig: { temperature: 0.7, maxOutputTokens: 800 }
        })
      });

      if (!response.ok) throw new Error(`API Error (${response.status})`);
      const resJson = await response.json();
      const rawText = resJson.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) throw new Error("No response generated.");

      setChatHistory(prev => [...prev, { role: 'model', text: rawText }]);
    } catch (err) {
      setChatHistory(prev => [...prev, { role: 'model', text: `⚠️ Error: ${err.message}. Please try again.` }]);
    } finally {
      setChatLoading(false);
    }
  };

  const documentContextString = () => {
    if (!documentData) return '';
    return `
      Summary: ${documentData.summary}
      Takeaways: ${documentData.keyTakeaways.join(' | ')}
      Vocabulary: ${documentData.vocabulary.map(v => `${v.word}: ${v.definition}`).join(' | ')}
    `;
  };

  // ==========================================================================
  // Sub-component Content Formatters
  // ==========================================================================
  const formatMarkdown = (text) => {
    if (!text) return '';
    return text.split('\n').map((line, idx) => {
      let trimmed = line.trim();
      if (!trimmed) return null;
      
      // Headers
      if (trimmed.startsWith('#')) {
        const level = (trimmed.match(/^#+/) || ['#'])[0].length;
        const clean = trimmed.replace(/^#+\s*/, '');
        const sizeClass = level === 1 ? 'text-2xl font-bold mt-4' : 'text-lg font-semibold mt-3';
        return <h4 key={idx} className={`${sizeClass} text-violet-400 font-heading`}>{clean}</h4>;
      }
      
      // Bullets
      if (trimmed.startsWith('*') || trimmed.startsWith('-')) {
        return (
          <ul key={idx} className="list-disc pl-5 my-1 text-slate-200 text-sm leading-relaxed">
            <li>{trimmed.substring(1).trim().replace(/\*\*(.*?)\*\*/g, '$1')}</li>
          </ul>
        );
      }

      // Strong / Bold inline parser helper
      const parts = trimmed.split(/\*\*(.*?)\*\*/g);
      return (
        <p key={idx} className="text-sm text-slate-200 leading-relaxed my-2">
          {parts.map((p, i) => i % 2 === 1 ? <strong key={i} className="text-violet-300 font-semibold">{p}</strong> : p)}
        </p>
      );
    });
  };

  // ==========================================================================
  // Render View Blocks
  // ==========================================================================
  return (
    <div className={`min-h-screen relative font-sans overflow-x-hidden transition-colors duration-300 ${theme === 'dark' ? 'bg-[#0a0a0f] text-slate-100 dark' : 'bg-slate-50 text-slate-800'}`}>
      
      {/* Dynamic Background Glows */}
      <div className="absolute top-[-200px] left-[-200px] w-[500px] h-[500px] rounded-full bg-violet-600/10 blur-[100px] pointer-events-none" />
      <div className="absolute bottom-[-200px] right-[-200px] w-[500px] h-[500px] rounded-full bg-cyan-500/10 blur-[100px] pointer-events-none" />

      <div className="max-w-6xl mx-auto p-4 md:p-6 flex flex-col min-h-screen gap-6">
        
        {/* Navigation Header */}
        <header className="flex justify-between items-center px-6 py-4 bg-white/5 dark:bg-[#12121e]/40 backdrop-blur-md border border-slate-200/10 dark:border-slate-800/40 rounded-2xl shadow-lg h-16">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-gradient-to-tr from-violet-600 to-cyan-400 rounded-xl flex items-center justify-center text-white">
              <GraduationCap className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold font-heading">
              Aura<span className="bg-gradient-to-r from-violet-400 to-cyan-300 bg-clip-text text-transparent">Study</span>
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button 
              onClick={toggleTheme} 
              className="p-2 rounded-full bg-slate-200/50 dark:bg-slate-800/40 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-200 transition-all"
              title="Toggle Theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button 
              onClick={() => setIsSettingsOpen(true)}
              className="flex items-center gap-2 px-4 py-2 border border-slate-300/20 rounded-xl hover:bg-white/5 font-semibold text-sm transition-all"
            >
              <Key className="w-4 h-4 text-violet-400" /> API Settings
            </button>
          </div>
        </header>

        <main className="flex-1 flex">
          
          {/* WELCOME / FILE INGESTION PAGE */}
          {!file && !documentData && (
            <section className="w-full flex">
              <div className="w-full max-w-2xl mx-auto my-auto p-8 bg-white/5 dark:bg-[#12121e]/40 backdrop-blur-md border border-slate-200/10 dark:border-slate-800/40 rounded-3xl shadow-xl flex flex-col items-center gap-8 text-center">
                
                <div className="flex flex-col gap-3">
                  <h2 className="text-3xl font-extrabold font-heading bg-gradient-to-r from-violet-400 to-cyan-300 bg-clip-text text-transparent">
                    Simplify Your Study Flow
                  </h2>
                  <p className="text-slate-400 text-sm max-w-lg leading-relaxed">
                    Upload any school note, textbook page (PDF), or handwritten note (Photo). 
                    Our Multimodal AI parses, clarifies, and structures it into interactive study aids instantly.
                  </p>
                </div>

                {/* Upload drag drop zone */}
                <div 
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => { e.preventDefault(); handleUpload(e); }}
                  onClick={() => document.getElementById('v0-file-input').click()}
                  className="w-full border-2 border-dashed border-slate-300/20 dark:border-slate-800/60 rounded-2xl py-12 px-6 flex flex-col items-center gap-4 bg-slate-500/5 hover:bg-violet-600/5 hover:border-violet-500/40 transition-all cursor-pointer group"
                >
                  <input 
                    type="file" 
                    id="v0-file-input" 
                    className="hidden" 
                    accept=".pdf,image/png,image/jpeg,image/jpg" 
                    onChange={handleUpload}
                  />
                  <div className="p-4 bg-slate-800/40 rounded-full group-hover:scale-110 group-hover:bg-violet-500/20 transition-all">
                    <Upload className="w-8 h-8 text-slate-400 group-hover:text-violet-400" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <h3 className="text-base font-semibold text-slate-200">Drag & Drop Study Material</h3>
                    <p className="text-xs text-slate-500">Supports PDFs, PNGs, and JPEGs up to 100MB</p>
                  </div>
                  <span className="text-xs uppercase font-bold tracking-wider text-slate-600">or</span>
                  <button className="px-5 py-2.5 bg-gradient-to-r from-violet-600 to-cyan-500 text-white rounded-xl shadow-lg hover:shadow-violet-600/20 hover:scale-[1.02] active:scale-100 transition-all text-xs font-bold">
                    Browse Local Files
                  </button>
                </div>

                {/* Loading state spinner */}
                {loading && (
                  <div className="flex items-center gap-3 text-cyan-400 font-semibold animate-pulse text-sm">
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span>{statusText}</span>
                  </div>
                )}

                {/* Warning banner */}
                {!apiKey && (
                  <div className="flex items-center gap-4 bg-amber-500/10 border border-amber-500/20 p-4 rounded-xl text-left w-full">
                    <Lock className="w-5 h-5 text-amber-500 flex-shrink-0" />
                    <div className="flex-1">
                      <p className="text-xs text-slate-200">
                        To begin studying, please configure your <strong>Gemini API Key</strong>. 
                        It is saved in your browser local storage.
                      </p>
                    </div>
                    <button 
                      onClick={() => setIsSettingsOpen(true)}
                      className="px-4 py-2 bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 font-bold rounded-lg text-xs transition-all"
                    >
                      Set Up
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* DOCUMENT DASHBOARD VIEW */}
          {file && documentData && (
            <section className="w-full grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6 items-start">
              
              {/* Left Sidebar Document Navigator */}
              <aside className="p-5 bg-white/5 dark:bg-[#12121e]/40 backdrop-blur-md border border-slate-200/10 dark:border-slate-800/40 rounded-2xl flex flex-col gap-6 shadow-md h-auto lg:h-[calc(100vh-140px)]">
                
                {/* Active Document Indicator */}
                <div className="flex items-center gap-3 p-3 bg-white/5 rounded-xl border border-white/5 relative group">
                  <div className="w-8 h-8 bg-cyan-500/10 rounded-lg flex items-center justify-center text-cyan-400">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="flex-1 overflow-hidden">
                    <h4 className="text-xs font-bold truncate text-slate-200" title={file.name}>
                      {file.name}
                    </h4>
                    <p className="text-[10px] text-slate-500">
                      {(file.size / (1024 * 1024)).toFixed(2)} MB
                    </p>
                  </div>
                  <button 
                    onClick={clearWorkspace}
                    className="p-1 hover:bg-red-500/20 text-slate-400 hover:text-red-400 rounded-full transition-all"
                    title="Remove Document"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Tab Navigation List */}
                <nav className="flex flex-col gap-1.5 flex-1">
                  <button 
                    onClick={() => setActiveTab('summary')}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-semibold text-xs transition-all text-left ${activeTab === 'summary' ? 'bg-violet-600/20 text-violet-400 border-l-4 border-violet-500' : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'}`}
                  >
                    <AlignLeft className="w-4 h-4" /> Simplified Guide
                  </button>
                  <button 
                    onClick={() => { setActiveTab('flashcards'); setIsFlipped(false); }}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-semibold text-xs transition-all text-left ${activeTab === 'flashcards' ? 'bg-violet-600/20 text-violet-400 border-l-4 border-violet-500' : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'}`}
                  >
                    <Clone className="w-4 h-4" /> 3D Flashcards
                  </button>
                  <button 
                    onClick={() => setActiveTab('quiz')}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-semibold text-xs transition-all text-left ${activeTab === 'quiz' ? 'bg-violet-600/20 text-violet-400 border-l-4 border-violet-500' : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'}`}
                  >
                    <ClipboardCheck className="w-4 h-4" /> Practice Quiz
                  </button>
                  <button 
                    onClick={() => setActiveTab('chat')}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-semibold text-xs transition-all text-left ${activeTab === 'chat' ? 'bg-violet-600/20 text-violet-400 border-l-4 border-violet-500' : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'}`}
                  >
                    <MessageSquare className="w-4 h-4" /> AI Study Chat
                  </button>
                </nav>

                <div className="border-t border-slate-800/40 pt-4">
                  <button 
                    onClick={clearWorkspace}
                    className="w-full flex items-center justify-center gap-2 py-2.5 border border-slate-300/20 hover:bg-white/5 text-slate-300 rounded-xl font-bold text-xs transition-all"
                  >
                    <Plus className="w-4 h-4" /> New Document
                  </button>
                </div>
              </aside>

              {/* Right Panel Main Workspace */}
              <article className="p-6 md:p-8 bg-white/5 dark:bg-[#12121e]/40 backdrop-blur-md border border-slate-200/10 dark:border-slate-800/40 rounded-2xl shadow-md h-auto lg:h-[calc(100vh-140px)] overflow-y-auto">
                
                {/* A. VIEW PANE: SIMPLIFIED NOTES */}
                {activeTab === 'summary' && (
                  <div className="flex flex-col gap-6 animate-fadeIn">
                    <div className="border-b border-slate-800/40 pb-4">
                      <h2 className="text-xl font-bold flex items-center gap-2 text-slate-100">
                        <Sparkles className="w-5 h-5 text-cyan-400" /> Simplified Study Guide
                      </h2>
                      <p className="text-xs text-slate-500">Core study concepts simplified by AI</p>
                    </div>

                    {/* Takeaways */}
                    <section className="p-5 bg-white/5 border border-white/5 rounded-xl">
                      <h3 className="text-sm font-bold text-violet-400 flex items-center gap-2 mb-3">
                        <Star className="w-4 h-4" /> Key takeaways
                      </h3>
                      <ul className="flex flex-col gap-2">
                        {documentData.keyTakeaways.map((takeaway, idx) => (
                          <li key={idx} className="text-xs text-slate-200 pl-4 relative before:content-['✦'] before:absolute before:left-0 before:text-violet-400">
                            {takeaway}
                          </li>
                        ))}
                      </ul>
                    </section>

                    {/* Summary Concept breakdown */}
                    <section className="p-5 bg-white/5 border border-white/5 rounded-xl">
                      <h3 className="text-sm font-bold text-cyan-400 flex items-center gap-2 mb-3">
                        <BookOpen className="w-4 h-4" /> Concept Breakdown
                      </h3>
                      <div>{formatMarkdown(documentData.summary)}</div>
                    </section>

                    {/* Vocabulary Glossary */}
                    <section className="p-5 bg-white/5 border border-white/5 rounded-xl">
                      <h3 className="text-sm font-bold text-violet-400 flex items-center gap-2 mb-3">
                        <GraduationCap className="w-4 h-4" /> Glossary Vocabulary
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {documentData.vocabulary.map((vocab, idx) => (
                          <div key={idx} className="p-3 border border-white/5 bg-[#12121e]/30 rounded-lg">
                            <strong className="text-xs text-slate-100 block mb-1">{vocab.word}</strong>
                            <p className="text-[11px] text-slate-400">{vocab.definition}</p>
                          </div>
                        ))}
                      </div>
                    </section>
                  </div>
                )}

                {/* B. VIEW PANE: 3D FLASHCARDS */}
                {activeTab === 'flashcards' && (
                  <div className="h-full flex flex-col items-center justify-center gap-8 min-h-[300px] animate-fadeIn">
                    <div className="text-center">
                      <h2 className="text-xl font-bold flex items-center justify-center gap-2 text-slate-100">
                        <Clone className="w-5 h-5 text-cyan-400" /> 3D Flashcards
                      </h2>
                      <p className="text-xs text-slate-500">Practice active recall. Flip to verify details.</p>
                    </div>

                    <div className="w-[380px] h-[220px] max-w-full perspective">
                      <div 
                        onClick={() => setIsFlipped(!isFlipped)}
                        className={`w-full h-full relative cursor-pointer transform-style duration-500 ${isFlipped ? 'rotate-y-180' : ''}`}
                      >
                        {/* Front card face */}
                        <div className="absolute inset-0 bg-white/5 dark:bg-[#12121e]/70 border border-slate-200/10 dark:border-slate-800/60 rounded-2xl p-6 flex flex-col justify-center items-center text-center backface-hidden shadow-lg">
                          <h3 className="text-base font-bold text-slate-100 max-w-xs">
                            {documentData.flashcards[cardIndex].question}
                          </h3>
                          <span className="text-[10px] text-slate-500 mt-6 uppercase tracking-wider flex items-center gap-1.5">
                            <RefreshCw className="w-3 h-3 animate-spin" /> Click to flip
                          </span>
                        </div>

                        {/* Back card face */}
                        <div className="absolute inset-0 bg-gradient-to-br from-violet-700 to-indigo-950 border border-violet-500/20 rounded-2xl p-6 flex flex-col justify-center items-center text-center backface-hidden rotate-y-180 shadow-lg">
                          <h3 className="text-sm font-semibold text-white max-w-xs">
                            {documentData.flashcards[cardIndex].answer}
                          </h3>
                          <span className="text-[10px] text-white/55 mt-6 uppercase tracking-wider">
                            Click to flip back
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Nav controls */}
                    <div className="flex items-center gap-5">
                      <button 
                        onClick={() => { if (cardIndex > 0) { setCardIndex(cardIndex - 1); setIsFlipped(false); } }}
                        disabled={cardIndex === 0}
                        className="w-10 h-10 rounded-full flex items-center justify-center bg-white/5 hover:bg-white/10 disabled:opacity-40 border border-white/5 text-slate-200 transition-all"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <span className="text-xs font-bold text-slate-400">
                        Card {cardIndex + 1} of {documentData.flashcards.length}
                      </span>
                      <button 
                        onClick={() => { if (cardIndex < documentData.flashcards.length - 1) { setCardIndex(cardIndex + 1); setIsFlipped(false); } }}
                        disabled={cardIndex === documentData.flashcards.length - 1}
                        className="w-10 h-10 rounded-full flex items-center justify-center bg-white/5 hover:bg-white/10 disabled:opacity-40 border border-white/5 text-slate-200 transition-all"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* C. VIEW PANE: COMPREHENSION QUIZ */}
                {activeTab === 'quiz' && (
                  <div className="flex flex-col gap-6 animate-fadeIn">
                    <div className="border-b border-slate-800/40 pb-4">
                      <h2 className="text-xl font-bold flex items-center gap-2 text-slate-100">
                        <ClipboardCheck className="w-5 h-5 text-cyan-400" /> Comprehension Check
                      </h2>
                      <p className="text-xs text-slate-500">Test your mastery of the materials</p>
                    </div>

                    {!quizComplete ? (
                      <div className="flex flex-col gap-5">
                        <div className="flex justify-between items-center bg-white/5 border border-white/5 rounded-xl px-4 py-3">
                          <span className="text-xs text-slate-400">
                            Question <strong>{quizQuestionIndex + 1}</strong> of {documentData.quiz.length}
                          </span>
                          <span className="text-xs font-bold text-cyan-400">
                            Current Score: {quizScore} / {documentData.quiz.length}
                          </span>
                        </div>

                        <div className="p-6 bg-white/5 border border-white/5 rounded-xl flex flex-col gap-4">
                          <h3 className="text-sm font-bold text-slate-100 leading-relaxed">
                            {documentData.quiz[quizQuestionIndex].question}
                          </h3>

                          <div className="flex flex-col gap-2">
                            {documentData.quiz[quizQuestionIndex].options.map((opt, idx) => {
                              let optionClass = 'bg-white/5 hover:bg-white/10 border-white/5 text-slate-200';
                              
                              if (selectedOption !== null) {
                                if (idx === documentData.quiz[quizQuestionIndex].correctOptionIndex) {
                                  optionClass = 'bg-green-500/15 border-green-500 text-green-400 font-bold';
                                } else if (idx === selectedOption) {
                                  optionClass = 'bg-red-500/15 border-red-500 text-red-400';
                                } else {
                                  optionClass = 'bg-white/5 opacity-40 border-white/5 text-slate-400';
                                }
                              }

                              return (
                                <button
                                  key={idx}
                                  disabled={selectedOption !== null}
                                  onClick={() => {
                                    setSelectedOption(idx);
                                    if (idx === documentData.quiz[quizQuestionIndex].correctOptionIndex) {
                                      setQuizScore(prev => prev + 1);
                                    }
                                  }}
                                  className={`w-full py-3 px-4 rounded-xl border text-left text-xs transition-all duration-200 ${optionClass}`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>

                          {selectedOption !== null && (
                            <div className="mt-4 p-4 bg-cyan-500/5 border border-cyan-500/20 rounded-xl animate-fadeIn text-xs leading-relaxed">
                              <strong className="text-cyan-400 block mb-1 font-bold flex items-center gap-1.5">
                                <Lightbulb className="w-4 h-4" /> Explanatory feedback
                              </strong>
                              <p className="text-slate-300">{documentData.quiz[quizQuestionIndex].explanation}</p>
                            </div>
                          )}
                        </div>

                        {selectedOption !== null && (
                          <div className="flex justify-end mt-2">
                            <button
                              onClick={() => {
                                if (quizQuestionIndex < documentData.quiz.length - 1) {
                                  setQuizQuestionIndex(prev => prev + 1);
                                  setSelectedOption(null);
                                } else {
                                  setQuizComplete(true);
                                }
                              }}
                              className="px-5 py-2.5 bg-gradient-to-r from-violet-600 to-cyan-500 text-white rounded-xl font-bold text-xs hover:scale-[1.02] transition-all"
                            >
                              {quizQuestionIndex === documentData.quiz.length - 1 ? 'Show Score' : 'Next Question'}
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="py-8 flex flex-col items-center gap-6 text-center animate-fadeIn">
                        <div className="w-16 h-16 rounded-full bg-cyan-500/10 flex items-center justify-center text-cyan-400">
                          <ClipboardCheck className="w-8 h-8" />
                        </div>
                        <div className="flex flex-col gap-2">
                          <h3 className="text-lg font-bold text-slate-100">Quiz Completed!</h3>
                          <p className="text-xs text-slate-400 max-w-xs leading-relaxed">
                            You scored <strong>{quizScore} out of {documentData.quiz.length}</strong>! 
                            {quizScore === documentData.quiz.length ? ' Absolute master class!' : ' Keep practicing!'}
                          </p>
                        </div>
                        <button
                          onClick={() => {
                            setQuizQuestionIndex(0);
                            setSelectedOption(null);
                            setQuizScore(0);
                            setQuizComplete(false);
                          }}
                          className="px-5 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl font-semibold text-xs text-slate-200 transition-all flex items-center gap-2"
                        >
                          <RefreshCw className="w-3.5 h-3.5" /> Retake Quiz
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* D. VIEW PANE: AI STUDY PARTNER CHAT */}
                {activeTab === 'chat' && (
                  <div className="h-full flex flex-col animate-fadeIn">
                    <div className="border-b border-slate-800/40 pb-4 mb-4 flex-shrink-0">
                      <h2 className="text-xl font-bold flex items-center gap-2 text-slate-100">
                        <MessageSquare className="w-5 h-5 text-cyan-400" /> AI Study Partner
                      </h2>
                      <p className="text-xs text-slate-500">Your custom tutor knows this document. Ask anything!</p>
                    </div>

                    {/* Chat Bubble Window */}
                    <div 
                      ref={chatWindowRef}
                      className="flex-1 overflow-y-auto pr-2 flex flex-col gap-4 h-[280px]"
                    >
                      <div className="p-4 bg-white/5 border border-white/5 rounded-2xl max-w-[85%] self-start text-xs leading-relaxed">
                        <p className="font-semibold text-cyan-400 mb-1">👋 AuraStudy AI Partner</p>
                        <p>I have finished digesting your notes. Ask me any question, for example:</p>
                        <ul className="list-disc pl-5 mt-2 flex flex-col gap-1 text-slate-300">
                          <li>"Explain the hardest concept using a simple analogy."</li>
                          <li>"Can you quiz me on one of the glossary terms?"</li>
                        </ul>
                      </div>

                      {chatHistory.map((msg, idx) => (
                        <div 
                          key={idx}
                          className={`p-4 rounded-2xl max-w-[85%] text-xs leading-relaxed ${msg.role === 'user' ? 'bg-violet-600 text-white self-end rounded-br-none shadow-md shadow-violet-600/10' : 'bg-white/5 border border-white/5 text-slate-200 self-start rounded-bl-none'}`}
                        >
                          {msg.role !== 'user' && <p className="font-semibold text-cyan-400 mb-1">AuraStudy AI Partner</p>}
                          <div>{formatMarkdown(msg.text)}</div>
                        </div>
                      ))}

                      {chatLoading && (
                        <div className="p-4 bg-white/5 border border-white/5 rounded-2xl max-w-[85%] self-start text-xs text-slate-400 animate-pulse flex items-center gap-2 rounded-bl-none">
                          <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-400" /> Tutor is typing...
                        </div>
                      )}
                    </div>

                    {/* Message input panel */}
                    <form onSubmit={handleChatSubmit} className="flex gap-2 border-t border-slate-800/40 pt-4 mt-4 flex-shrink-0">
                      <input
                        type="text"
                        disabled={chatLoading}
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder="Ask your AI tutor a question..."
                        className="flex-1 px-4 py-3 bg-white/5 focus:bg-white/10 border border-slate-200/5 focus:border-violet-500 rounded-xl focus:outline-none text-xs text-slate-200 placeholder-slate-500 transition-all"
                      />
                      <button
                        type="submit"
                        disabled={chatLoading}
                        className="w-10 h-10 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 flex items-center justify-center text-white hover:scale-105 active:scale-100 disabled:opacity-40 transition-all shadow-md shadow-violet-600/10"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  </div>
                )}
              </article>
            </section>
          )}
        </main>
      </div>

      {/* SETTINGS DIALOG MODAL */}
      {isSettingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
          <div className="w-full max-w-md bg-[#12121e]/90 border border-slate-800 rounded-2xl p-6 flex flex-col gap-5 shadow-2xl animate-pop">
            
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <Key className="w-5 h-5 text-violet-400" /> API Configuration
              </h3>
              <button 
                onClick={() => setIsSettingsOpen(false)} 
                className="text-slate-400 hover:text-red-400 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Gemini API Key
                </label>
                <input 
                  type="password"
                  id="v0-api-key"
                  placeholder="Paste your key AIzaSy..."
                  defaultValue={apiKey}
                  className="w-full px-4 py-3 bg-white/5 border border-slate-800 rounded-xl focus:outline-none focus:border-violet-500 text-xs text-slate-200 transition-all"
                />
                <p className="text-[10px] text-slate-500 leading-normal mt-0.5">
                  Saved securely in your browser's local storage to call Google's API directly.
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  AI Model Engine
                </label>
                <select 
                  id="v0-model-select"
                  defaultValue={model}
                  className="w-full px-3 py-3 bg-[#0a0a0f] border border-slate-800 rounded-xl focus:outline-none focus:border-violet-500 text-xs text-slate-200 cursor-pointer"
                >
                  <option value="gemini-1.5-flash">Gemini 1.5 Flash (Super Fast & Light)</option>
                  <option value="gemini-2.0-flash">Gemini 2.0 Flash (Recommended)</option>
                  <option value="gemini-2.5-flash">Gemini 2.5 Flash (Newest Standard)</option>
                  <option value="gemini-1.5-pro">Gemini 1.5 Pro (Powerful, Slower)</option>
                </select>
              </div>

              <div className="p-3 bg-violet-600/5 border border-violet-500/10 rounded-xl text-[10px] leading-relaxed text-slate-400">
                💡 Need an API Key? Get a free key in 60 seconds from the{' '}
                <a 
                  href="https://aistudio.google.com/" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="text-cyan-400 font-bold hover:underline"
                >
                  Google AI Studio Dashboard ↗
                </a>.
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-800 pt-4">
              <button 
                onClick={() => setIsSettingsOpen(false)}
                className="px-4 py-2 border border-slate-800 text-slate-400 rounded-xl font-bold text-xs hover:bg-white/5 transition-all"
              >
                Cancel
              </button>
              <button 
                onClick={() => {
                  const keyVal = document.getElementById('v0-api-key').value;
                  const modelVal = document.getElementById('v0-model-select').value;
                  saveSettings(keyVal, modelVal);
                }}
                className="px-5 py-2 bg-gradient-to-r from-violet-600 to-cyan-500 text-white rounded-xl font-bold text-xs hover:scale-105 active:scale-100 transition-all"
              >
                Save configurations
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
