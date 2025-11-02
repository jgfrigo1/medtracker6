
import React from 'react';
import { useAppContext } from '../../context/AppContext.tsx';

export default function LoginScreen() {
    const { login, isLoading } = useAppContext();

    const handleLogin = () => {
        // The login function in context no longer takes a password
        (login as () => void)();
    }

    return (
        <div className="flex items-center justify-center min-h-screen bg-slate-100">
            <div className="w-full max-w-sm p-8 space-y-6 bg-white rounded-xl shadow-lg text-center">
                <div>
                    <h1 className="text-3xl font-bold text-slate-800">Monitor de Salud</h1>
                    <p className="mt-2 text-slate-500">
                        Inicie sesión con su cuenta de Google para sincronizar sus datos de forma segura.
                    </p>
                </div>

                <div className="pt-2">
                    <button
                        type="button"
                        onClick={handleLogin}
                        disabled={isLoading}
                        className="w-full flex items-center justify-center gap-3 px-4 py-3 font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors duration-300 disabled:bg-slate-200 disabled:cursor-wait"
                    >
                        <svg className="w-5 h-5" viewBox="0 0 48 48">
                            <path fill="#4285F4" d="M24 9.5c3.23 0 6.13 1.11 8.4 3.29l6.3-6.3C34.93 2.67 29.93 0 24 0 14.89 0 7.21 5.34 3.03 12.89l7.85 6.07C12.33 13.34 17.68 9.5 24 9.5z"></path>
                            <path fill="#34A853" d="M46.98 24.55c0-1.58-.15-3.12-.42-4.6H24v8.69h12.94c-.56 2.8-2.18 5.18-4.59 6.81l7.5 5.82C45.34 37.88 48 31.7 48 24c0-.79-.07-1.56-.18-2.32l-1.84-.13z"></path>
                            <path fill="#FBBC05" d="M10.88 28.96C10.33 27.27 10 25.43 10 23.5s.33-1.77.88-3.46l-7.85-6.07C1.03 18.05 0 21.15 0 24.5s1.03 6.45 3.03 9.49l7.85-6.03z"></path>
                            <path fill="#EA4335" d="M24 48c5.93 0 10.93-2.67 14.7-6.51l-7.5-5.82c-2.02 1.36-4.58 2.18-7.2 2.18-6.32 0-11.67-3.84-13.12-9.17l-7.85 6.07C7.21 42.66 14.89 48 24 48z"></path>
                            <path fill="none" d="M0 0h48v48H0z"></path>
                        </svg>
                        {isLoading ? 'Inicializando...' : 'Iniciar sesión con Google'}
                    </button>
                </div>
                 <p className="text-xs text-slate-400">
                    Sus datos se guardarán en una carpeta privada de la aplicación en su Google Drive.
                </p>
            </div>
        </div>
    );
}