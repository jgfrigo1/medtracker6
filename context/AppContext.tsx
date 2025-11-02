
import React, { createContext, useContext, ReactNode, useState, useEffect, useCallback } from 'react';
import type { AppContextType, HealthData, StandardPattern, DailyData, UserDataBundle } from '../types.ts';
import * as googleDrive from '../services/googleDriveService.ts';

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
    const [isLoading, setIsLoading] = useState(true);

    const [healthData, setHealthData] = useState<HealthData>(defaultHealthData);
    const [medications, setMedications] = useState<string[]>(defaultMedications);
    const [standardPattern, setStandardPattern] = useState<StandardPattern>(defaultStandardPattern);

    const loadDataFromDrive = useCallback(async () => {
        setIsLoading(true);
        try {
            const data = await googleDrive.loadData(defaultUserDataBundle);
            setHealthData(data.healthData || defaultHealthData);
            setMedications(data.medications || defaultMedications);
            setStandardPattern(data.standardPattern || defaultStandardPattern);
        } catch (error) {
            console.error("Failed to load data from Google Drive", error);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        const handleAuthChange = (isSignedIn: boolean) => {
            setIsAuthenticated(isSignedIn);
            if (isSignedIn) {
                loadDataFromDrive();
            } else {
                setHealthData(defaultHealthData);
                setMedications(defaultMedications);
                setStandardPattern(defaultStandardPattern);
                setIsLoading(false);
            }
        };
        googleDrive.initGoogleClient(handleAuthChange);
    }, [loadDataFromDrive]);
    
    const saveDataToDrive = useCallback(async (data: UserDataBundle) => {
        if (!isAuthenticated) return;
        try {
            await googleDrive.saveData(data);
        } catch (error) {
            console.error("Failed to save data to Google Drive", error);
        }
    }, [isAuthenticated]);

    const login = () => {
        googleDrive.signIn();
    };

    const logout = () => {
        googleDrive.signOut();
    };

    const updateHealthData = async (date: string, data: DailyData) => {
        const newHealthData = { ...healthData, [date]: data };
        setHealthData(newHealthData);
        await saveDataToDrive({ healthData: newHealthData, medications, standardPattern });
    };

    const addMedication = async (med: string) => {
        if (!medications.includes(med)) {
            const newMedications = [...medications, med].sort();
            setMedications(newMedications);
            await saveDataToDrive({ healthData, medications: newMedications, standardPattern });
        }
    };

    const editMedication = async (oldMed: string, newMed: string) => {
        const newHealthData: HealthData = JSON.parse(JSON.stringify(healthData));
        for (const date in newHealthData) {
            for (const time in newHealthData[date]) {
                const slot = newHealthData[date][time];
                if (slot && Array.isArray(slot.medications)) {
                   slot.medications = slot.medications.map(m => (m === oldMed ? newMed : m));
                }
            }
        }

        const newStandardPattern: StandardPattern = JSON.parse(JSON.stringify(standardPattern));
        for (const time in newStandardPattern) {
            if (Array.isArray(newStandardPattern[time])) {
                newStandardPattern[time] = newStandardPattern[time].map(m => (m === oldMed ? newMed : m));
            }
        }

        const newMedications = medications.map(m => (m === oldMed ? newMed : m)).sort();
        
        setHealthData(newHealthData);
        setStandardPattern(newStandardPattern);
        setMedications(newMedications);
        await saveDataToDrive({ healthData: newHealthData, medications: newMedications, standardPattern: newStandardPattern });
    };

    const deleteMedication = async (medToDelete: string) => {
        const newHealthData: HealthData = JSON.parse(JSON.stringify(healthData));
        for (const date in newHealthData) {
            for (const time in newHealthData[date]) {
                 const slot = newHealthData[date][time];
                 if (slot && Array.isArray(slot.medications)) {
                    slot.medications = slot.medications.filter(m => m !== medToDelete)
                 }
            }
        }
        
        const newStandardPattern: StandardPattern = {};
        for (const time in standardPattern) {
            const filteredMeds = standardPattern[time].filter(m => m !== medToDelete);
            if (filteredMeds.length > 0) {
                newStandardPattern[time] = filteredMeds;
            }
        }
        
        const newMedications = medications.filter(m => m !== medToDelete);

        setHealthData(newHealthData);
        setStandardPattern(newStandardPattern);
        setMedications(newMedications);
        await saveDataToDrive({ healthData: newHealthData, medications: newMedications, standardPattern: newStandardPattern });
    };
    
    const updateStandardPattern = async (pattern: StandardPattern) => {
        setStandardPattern(pattern);
        await saveDataToDrive({ healthData, medications, standardPattern: pattern });
    };
    
    const value: AppContextType = {
        isAuthenticated,
        login: login as any, // Cast to avoid changing the type definition for now
        logout,
        healthData,
        medications,
        standardPattern,
        isLoading,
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