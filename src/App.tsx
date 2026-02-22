import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Building2, 
  Users, 
  Gavel, 
  Send, 
  History, 
  FileText, 
  ChevronRight, 
  Loader2,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Download
} from 'lucide-react';
import { generateResponse, getPrecedents } from './services/gemini';

type AgentType = 'RESIDENT' | 'DEVELOPER' | 'OFFICER';

interface Message {
  id: string;
  type: AgentType;
  content: string;
  timestamp: Date;
}

export default function App() {
  const [proposal, setProposal] = useState('');
  const [council, setCouncil] = useState('Waltham Forest');
  const [isSimulating, setIsSimulating] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const councils = [
    "Waltham Forest", "Haringey", "Camden", "Islington", "Westminster", "Hackney", "Southwark", "Lambeth"
  ];

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const runSimulation = async () => {
    if (!proposal.trim()) return;
    
    setIsSimulating(true);
    setMessages([]);
    setCurrentStep(1);
    setError(null);

    try {
      // 1. Local Resident Objection
      const rejections = await getPrecedents(proposal, council, 'Refused');
      const rejectionContext = rejections.map((r: any) => r.proposal).join('\n');
      
      const residentPrompt = `
        You are a concerned local resident objecting to an urban planning proposal in ${council}.
        PROPOSAL: ${proposal}
        HISTORICAL REJECTIONS IN THIS AREA: ${rejectionContext || "No specific precedent found, but use general planning concerns like noise, traffic, and character."}
        
        Write a formal objection letter. Use historical rejections (if provided) to justify why this violates policy (e.g., noise, traffic, loss of light). Keep it under 200 words.
      `;
      
      const objection = await generateResponse(residentPrompt, "You are a Local Resident advocate.");
      const objectionMsg: Message = { id: '1', type: 'RESIDENT', content: objection || '', timestamp: new Date() };
      setMessages(prev => [...prev, objectionMsg]);
      setCurrentStep(2);

      // 2. Developer Defense
      const approvals = await getPrecedents(proposal, council, 'Approved');
      const approvalContext = approvals.map((r: any) => r.proposal).join('\n');

      const developerPrompt = `
        You are the property developer defending your proposal against an objection in ${council}.
        PROPOSAL: ${proposal}
        RESIDENT OBJECTION: ${objection}
        HISTORICAL APPROVALS: ${approvalContext || "No specific precedent found, but focus on economic benefits, modernization, and mitigation measures."}
        
        Write a formal defense. Use historical approvals (if provided) to show how similar concerns were mitigated in the past. Keep it under 200 words.
      `;

      const defense = await generateResponse(developerPrompt, "You are a professional Property Developer.");
      const defenseMsg: Message = { id: '2', type: 'DEVELOPER', content: defense || '', timestamp: new Date() };
      setMessages(prev => [...prev, defenseMsg]);
      setCurrentStep(3);

      // 3. Planning Officer Verdict
      const officerPrompt = `
        You are the Senior Planning Officer. Evaluate this case:
        PROPOSAL: ${proposal}
        RESIDENT OBJECTION: ${objection}
        DEVELOPER DEFENSE: ${defense}
        
        Issue a verdict ("Approved", "Approved with Conditions", or "Refused") and provide a detailed rationale based on the debate.
      `;

      const verdict = await generateResponse(officerPrompt, "You are a Senior Planning Officer with 20 years of experience.");
      const verdictMsg: Message = { id: '3', type: 'OFFICER', content: verdict || '', timestamp: new Date() };
      setMessages(prev => [...prev, verdictMsg]);
      setCurrentStep(4);

    } catch (err) {
      console.error(err);
      setError("An error occurred during the simulation. Please check your API key and connection.");
    } finally {
      setIsSimulating(false);
    }
  };

  const exportLaTeX = () => {
    const objection = messages.find(m => m.type === 'RESIDENT')?.content || '';
    const defense = messages.find(m => m.type === 'DEVELOPER')?.content || '';
    const verdict = messages.find(m => m.type === 'OFFICER')?.content || '';

    const latex = `\\documentclass[11pt,a4paper]{article}
\\usepackage[utf8]{inputenc}
\\usepackage{geometry}
\\geometry{margin=1in}
\\usepackage{parskip}

\\title{Multi-Agent Planning Committee Simulation Trace}
\\author{Automated AI Orchestrator}
\\date{\\today}

\\begin{document}

\\maketitle

\\section{Original Proposal (${council})}
${proposal}

\\section{Agent 1: Resident Objection}
${objection}

\\section{Agent 2: Developer Defense}
${defense}

\\section{Agent 3: Officer Verdict}
${verdict}

\\end{document}`;

    const blob = new Blob([latex], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'simulation_report.tex';
    a.click();
  };

  return (
    <div className="flex h-screen bg-[#F8F9FA] text-[#141414] font-sans overflow-hidden">
      {/* Sidebar - Configuration */}
      <aside className="w-80 bg-white border-r border-gray-200 flex flex-col shrink-0">
        <div className="p-6 border-b border-gray-100">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-8 h-8 bg-emerald-600 rounded-lg flex items-center justify-center text-white">
              <Building2 size={18} />
            </div>
            <h1 className="font-bold text-lg tracking-tight">Planning AI</h1>
          </div>
          <p className="text-[10px] uppercase tracking-widest text-gray-400 font-bold">Committee Simulator</p>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          <section>
            <h3 className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-4 flex items-center gap-2">
              <Gavel size={14} />
              Simulation Parameters
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-2">Council Jurisdiction</label>
                <select 
                  value={council}
                  onChange={(e) => setCouncil(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all"
                >
                  {councils.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-100">
                <p className="text-[11px] text-emerald-800 leading-relaxed font-medium">
                  <strong>RAG Enabled:</strong> Arguments are grounded in historical UK planning precedents for {council}.
                </p>
              </div>
            </div>
          </section>

          <section>
            <h3 className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-4">Progress</h3>
            <div className="space-y-3">
              <StepItem label="Resident Review" active={currentStep === 1} completed={currentStep > 1} />
              <StepItem label="Developer Defense" active={currentStep === 2} completed={currentStep > 2} />
              <StepItem label="Officer Deliberation" active={currentStep === 3} completed={currentStep > 3} />
              <StepItem label="Final Verdict" active={currentStep === 4} completed={currentStep >= 4} />
            </div>
          </section>
        </div>

        <div className="p-6 border-t border-gray-100">
          <button 
            onClick={exportLaTeX}
            disabled={messages.length < 3}
            className="w-full flex items-center justify-center gap-2 py-2.5 text-xs font-bold text-gray-600 hover:text-emerald-600 border border-gray-200 rounded-lg hover:border-emerald-200 transition-all disabled:opacity-30"
          >
            <Download size={14} />
            Export Report (.tex)
          </button>
        </div>
      </aside>

      {/* Main Content - Chat Interface */}
      <main className="flex-1 flex flex-col relative bg-white">
        {/* Chat Header */}
        <div className="px-8 py-4 border-b border-gray-100 flex items-center justify-between bg-white/80 backdrop-blur-sm sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <Users size={18} className="text-gray-400" />
            <span className="text-sm font-semibold text-gray-600">Committee Chamber</span>
          </div>
          {isSimulating && (
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-600">
              <Loader2 size={14} className="animate-spin" />
              <span>Agents are debating...</span>
            </div>
          )}
        </div>

        {/* Messages Area */}
        <div 
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-8 space-y-8 scroll-smooth"
        >
          {messages.length === 0 && !isSimulating && (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-6">
              <div className="w-16 h-16 bg-gray-50 rounded-2xl flex items-center justify-center text-gray-300">
                <FileText size={32} />
              </div>
              <div>
                <h2 className="text-xl font-serif italic mb-2">Ready for Deliberation</h2>
                <p className="text-sm text-gray-500 leading-relaxed">
                  Submit an urban planning proposal below to watch the autonomous agents debate its approval based on historical precedents.
                </p>
              </div>
            </div>
          )}

          <AnimatePresence mode="popLayout">
            {messages.map((msg) => (
              <motion.div 
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex gap-4 ${msg.type === 'OFFICER' ? 'bg-emerald-50/50 p-6 rounded-2xl border border-emerald-100/50' : ''}`}
              >
                <AgentAvatar type={msg.type} />
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-widest font-black text-gray-400">
                      {msg.type === 'RESIDENT' ? 'Local Resident' : msg.type === 'DEVELOPER' ? 'Lead Developer' : 'Senior Planning Officer'}
                    </span>
                    <span className="text-[10px] font-mono text-gray-300">{msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <div className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
                    {msg.content}
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* Input Area */}
        <div className="p-8 border-t border-gray-100 bg-gray-50/50">
          <div className="max-w-4xl mx-auto relative">
            <textarea 
              value={proposal}
              onChange={(e) => setProposal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !isSimulating && proposal.trim()) {
                  e.preventDefault();
                  runSimulation();
                }
              }}
              placeholder="Enter your planning proposal (e.g., 'Convert retail unit into late-night pub')..."
              className="w-full bg-white border border-gray-200 rounded-2xl px-6 py-4 pr-16 text-sm focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none transition-all shadow-sm min-h-[100px] max-h-[300px] resize-none"
              disabled={isSimulating}
            />
            <button 
              onClick={runSimulation}
              disabled={isSimulating || !proposal.trim()}
              className="absolute bottom-4 right-4 p-3 bg-[#141414] text-white rounded-xl hover:bg-emerald-600 disabled:opacity-20 transition-all active:scale-95"
            >
              {isSimulating ? <Loader2 className="animate-spin" size={20} /> : <Send size={20} />}
            </button>
          </div>
          <p className="text-center text-[10px] text-gray-400 mt-4">
            Press Enter to submit • Shift + Enter for new line
          </p>
        </div>

        {error && (
          <div className="absolute top-20 left-1/2 -translate-x-1/2 bg-red-50 text-red-600 px-4 py-2 rounded-full text-xs font-bold border border-red-100 shadow-lg flex items-center gap-2">
            <AlertCircle size={14} />
            {error}
          </div>
        )}
      </main>
    </div>
  );
}

function StepItem({ label, active, completed }: { label: string, active: boolean, completed: boolean }) {
  return (
    <div className={`flex items-center gap-3 transition-all ${active ? 'opacity-100' : completed ? 'opacity-60' : 'opacity-20'}`}>
      <div className={`w-5 h-5 rounded-full flex items-center justify-center border ${
        completed ? 'bg-emerald-500 border-emerald-500 text-white' : 
        active ? 'border-[#141414] animate-pulse' : 'border-[#141414]/20'
      }`}>
        {completed ? <CheckCircle2 size={12} /> : <div className="w-1.5 h-1.5 rounded-full bg-current" />}
      </div>
      <span className="text-xs font-bold">{label}</span>
    </div>
  );
}

function AgentAvatar({ type }: { type: AgentType }) {
  const colors = {
    RESIDENT: 'bg-amber-100 text-amber-700 border-amber-200',
    DEVELOPER: 'bg-blue-100 text-blue-700 border-blue-200',
    OFFICER: 'bg-emerald-100 text-emerald-700 border-emerald-200'
  };

  const icons = {
    RESIDENT: <Users size={20} />,
    DEVELOPER: <Building2 size={20} />,
    OFFICER: <Gavel size={20} />
  };

  return (
    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center border-2 ${colors[type]} shrink-0 shadow-sm`}>
      {icons[type]}
    </div>
  );
}
