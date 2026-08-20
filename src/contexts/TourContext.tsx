
import React, { createContext, useContext, useRef, useCallback, useMemo } from 'react';
import { driver, Driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import { getStudentTourSteps, getTeacherTourSteps } from '../config/tourSteps';

interface TourContextType {
    startTour: (role: 'student' | 'teacher', gender?: 'male' | 'female' | null, force?: boolean) => void;
}

const TourContext = createContext<TourContextType | undefined>(undefined);

export const TourProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const driverObj = useRef<Driver | null>(null);

    const startTour = useCallback((role: 'student' | 'teacher', gender: 'male' | 'female' | null = null, force = false) => {
        const tourKey = `itqan_tour_seen_${role}`;

        // Check if already seen
        if (!force && localStorage.getItem(tourKey)) {
            return;
        }

        const steps = role === 'student' ? getStudentTourSteps(gender) : getTeacherTourSteps(gender);

        // Initialize driver
        driverObj.current = driver({
            showProgress: true,
            animate: true,
            steps: steps,
            nextBtnText: 'التالي',
            prevBtnText: 'السابق',
            doneBtnText: 'إنهاء',
            onDestroyed: () => {
                // Mark as seen when finished or skipped
                localStorage.setItem(tourKey, 'true');
            }
        });

        driverObj.current.drive();
    }, []);

    const value = useMemo(() => ({ startTour }), [startTour]);

    return (
        <TourContext.Provider value={value}>
            {children}
        </TourContext.Provider>
    );
};

export const useTour = () => {
    const context = useContext(TourContext);
    if (!context) {
        throw new Error('useTour must be used within a TourProvider');
    }
    return context;
};
