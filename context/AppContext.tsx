
import React, { createContext, useContext, ReactNode, useState, useEffect, useRef, useCallback } from 'react';
import type { AppContextType, HealthData, StandardPattern, DailyData, UserDataBundle, UserProfile } from '../types.ts';
import { initGoogleClient, signIn, signOut, loadData, saveData, getUserProfile } from '../services/googleDriveService.ts';

const AppContext = createContext<AppContextType | undefined>(undefined);

type AppProviderProps = {
    children: ReactNode;
};

const defaultHealthData: HealthData = {};
const defaultMedications: string[] = ['Medicina A', 'Medicina B'];
const defaultStandardPattern: StandardPattern = {};
const defaultUserDataBundle: UserDataBundle = {
    healthData: defaultHealthData,
    medications: defaultMedications,
    standardPattern: defaultStandardPattern,
};


export const AppProvider = ({ children }: AppProviderProps) => {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [isLoading, setIsLoading] = useState(true); // Tracks initial client readiness
    const [isDataLoading, setIsDataLoading] = useState(false); // Tracks data fetch from drive
    const [isSaving, setIsSaving] = useState(false);
    const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

    const [healthData, setHealthData] = useState<HealthData>(defaultHealthData);
    const [medications, setMedications] = useState<string[]>(defaultMedications);
    const [standardPattern, setStandardPattern] = useState<StandardPattern>(defaultStandardPattern);
    
    // Refs to hold the latest state for debounced save function
    const healthDataRef = useRef(healthData);
    const medicationsRef = useRef(medications);
    const standardPatternRef = useRef(standardPattern);
    const authRef = useRef(isAuthenticated);

    useEffect(() => { healthDataRef.current = healthData; }, [healthData]);
    useEffect(() => { medicationsRef.current = medications; }, [medications]);
    useEffect(() => { standardPatternRef.current = standardPattern; }, [standardPattern]);
    useEffect(() => { authRef.current = isAuthenticated; }, [isAuthenticated]);

    const saveDataTimeout = useRef<number | null>(null);

    const saveDataToDrive = useCallback(() => {
        if (saveDataTimeout.current) {
            clearTimeout(saveDataTimeout.current);
        }
        saveDataTimeout.current = window.setTimeout(async () => {
            if (!authRef.current) return;
            setIsSaving(true);
            const dataBundle: UserDataBundle = {
                healthData: healthDataRef.current,
                medications: medicationsRef.current,
                standardPattern: standardPatternRef.current,
            };
            try {
                await saveData(dataBundle);
            } catch (error) {
                console.error("Failed to save data to Google Drive:", error);
                // Optionally, notify the user of the failure
            } finally {
                setIsSaving(false);
            }
        }, 2000); // 2-second debounce
    }, []);

    const loadInitialUserData = async () => {
        setIsDataLoading(true);
        try {
            const profile = await getUserProfile();
            setUserProfile(profile);
            const data = await loadData(defaultUserDataBundle);
            setHealthData(data.healthData || defaultHealthData);
            setMedications(data.medications || defaultMedications);
            setStandardPattern(data.standardPattern || defaultStandardPattern);
        } catch (error) {
            console.error("Failed to load user data:", error);
            // Handle error, maybe sign out user or show a message
        } finally {
            setIsDataLoading(false);
        }
    };

    const handleAuthChange = useCallback((isSignedIn: boolean) => {
        setIsAuthenticated(isSignedIn);
        if (isSignedIn) {
            loadInitialUserData();
        } else {
            // Reset state on logout
            setUserProfile(null);
            setHealthData(defaultHealthData);
            setMedications(defaultMedications);
            setStandardPattern(defaultStandardPattern);
        }
        setIsLoading(false); // Google Client is ready
    }, []);

    useEffect(() => {
        initGoogleClient(handleAuthChange);
    }, [handleAuthChange]);


    const googleSignIn = () => {
        signIn();
    };

    const logout = () => {
        signOut();
    };

    const updateHealthData = async (date: string, data: DailyData) => {
        setHealthData(prev => ({ ...prev, [date]: data }));
        saveDataToDrive();
    };

    const addMedication = async (med: string) => {
        if (!medications.includes(med)) {
            setMedications(prev => [...prev, med].sort());
            saveDataToDrive();
        }
    };

    const editMedication = async (oldMed: string, newMed: string) => {
        const newHealthData: HealthData = {};
        for (const date in healthData) {
            newHealthData[date] = {};
            for (const time in healthData[date]) {
                newHealthData[date][time] = {
                    ...healthData[date][time],
                    medications: healthData[date][time].medications.map(m => (m === oldMed ? newMed : m))
                };
            }
        }

        const newStandardPattern: StandardPattern = {};
        for (const time in standardPattern) {
            newStandardPattern[time] = standardPattern[time].map(m => (m === oldMed ? newMed : m));
        }

        setHealthData(newHealthData);
        setStandardPattern(newStandardPattern);
        setMedications(prev => prev.map(m => (m === oldMed ? newMed : m)).sort());
        saveDataToDrive();
    };

    const deleteMedication = async (medToDelete: string) => {
        const newHealthData: HealthData = {};
        for (const date in healthData) {
            newHealthData[date] = {};
            for (const time in healthData[date]) {
                newHealthData[date][time] = {
                    ...healthData[date][time],
                    medications: healthData[date][time].medications.filter(m => m !== medToDelete)
                };
            }
        }
        
        const newStandardPattern: StandardPattern = {};
        for (const time in standardPattern) {
            const filteredMeds = standardPattern[time].filter(m => m !== medToDelete);
            if (filteredMeds.length > 0) {
                newStandardPattern[time] = filteredMeds;
            }
        }
        
        setHealthData(newHealthData);
        setStandardPattern(newStandardPattern);
        setMedications(prev => prev.filter(m => m !== medToDelete));
        saveDataToDrive();
    };
    
    const updateStandardPattern = async (pattern: StandardPattern) => {
        setStandardPattern(pattern);
        saveDataToDrive();
    };
    
    const value: AppContextType = {
        isAuthenticated,
        googleSignIn,
        logout,
        healthData,
        medications,
        standardPattern,
        isLoading,
        isDataLoading,
        isSaving,
        userProfile,
        updateHealthData,
        addMedication,
        editMedication,
        deleteMedication,
        updateStandardPattern,
    };

    return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useAppContext = () => {
    const context = useContext(AppContext);
    if (context === undefined) {
        throw new Error('useAppContext must be used within an AppProvider');
    }
    return context;
};
