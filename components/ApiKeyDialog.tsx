
import React from 'react';

interface ApiKeyDialogProps {
  onSuccess: () => void;
}

const ApiKeyDialog: React.FC<ApiKeyDialogProps> = ({ onSuccess }) => {
  const handleOpenKeyPicker = async () => {
    try {
      if ((window as any).aistudio?.openSelectKey) {
        await (window as any).aistudio.openSelectKey();
        onSuccess();
      } else {
        alert("API Key selection is only available in the AI Studio environment.");
      }
    } catch (err) {
      console.error("Failed to select key", err);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl max-w-md w-full p-8 text-center shadow-2xl">
        <div className="mb-6">
          <div className="w-16 h-16 bg-blue-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Connect Your Engine</h2>
          <p className="text-zinc-400 text-sm">
            To unlock high-fidelity image generation and advanced reasoning, please select a paid Google Cloud API key.
          </p>
        </div>

        <button
          onClick={handleOpenKeyPicker}
          className="w-full py-4 bg-white text-black font-bold rounded-xl hover:bg-zinc-200 transition-colors mb-4"
        >
          Select API Key
        </button>

        <p className="text-xs text-zinc-500">
          Make sure your project has billing enabled. 
          <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" className="text-blue-400 hover:underline ml-1">
            Learn more about billing.
          </a>
        </p>
      </div>
    </div>
  );
};

export default ApiKeyDialog;
