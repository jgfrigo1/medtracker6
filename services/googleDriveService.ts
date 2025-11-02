// This service encapsulates all interactions with Google's APIs.

import type { UserDataBundle, UserProfile } from '../types.ts';

// Assumes `process.env` is populated by the build environment.
const CLIENT_ID = process.env.GOOGLE_CLIENT_ID; 
const API_KEY = process.env.API_KEY;

const DISCOVERY_DOCS = ["https://www.googleapis.com/discovery/v1/apis/drive/v3/rest"];
// Scope to create and manage files created by this app only, plus profile info.
const SCOPES = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email';
const DATA_FILE_NAME = 'health_monitor_data.json';

let gapi = (window as any).gapi;
let google = (window as any).google;
let tokenClient: any = null;
let onAuthChangeCallback: (isSignedIn: boolean) => void;

/**
 * Initializes the GAPI client and the GSI token client.
 * This function should be called once when the application loads.
 */
export async function initGoogleClient(authCallback: (isSignedIn: boolean) => void) {
    onAuthChangeCallback = authCallback;
    
    await new Promise<void>((resolve) => {
        const interval = setInterval(() => {
            if ((window as any).gapi && (window as any).google) {
                gapi = (window as any).gapi;
                google = (window as any).google;
                clearInterval(interval);
                resolve();
            }
        }, 100);
    });
    
    gapi.load('client', async () => {
        await gapi.client.init({
            apiKey: API_KEY,
            discoveryDocs: DISCOVERY_DOCS,
        });

        tokenClient = google.accounts.oauth2.initTokenClient({
            client_id: CLIENT_ID,
            scope: SCOPES,
            callback: (tokenResponse: any) => {
                 if (tokenResponse && tokenResponse.access_token) {
                    gapi.client.setToken(tokenResponse);
                    onAuthChangeCallback(true);
                } else {
                    // Handle token response error
                    console.error("No access token found in response:", tokenResponse);
                    onAuthChangeCallback(false);
                }
            },
        });
        
        if (gapi.client.getToken() !== null) {
            onAuthChangeCallback(true);
        } else {
             onAuthChangeCallback(false);
        }
    });
}

/**
 *  Sign in the user.
 */
export function signIn() {
    if (!tokenClient) {
        console.error("Token client not initialized.");
        return;
    }
    tokenClient.requestAccessToken({ prompt: 'consent' });
}

/**
 *  Sign out the user.
 */
export function signOut() {
    const token = gapi.client.getToken();
    if (token !== null) {
        google.accounts.oauth2.revoke(token.access_token, () => {
            gapi.client.setToken(null);
            onAuthChangeCallback(false);
        });
    }
}

/**
 * Get the current user's profile information.
 */
export async function getUserProfile(): Promise<UserProfile> {
     try {
        const response = await gapi.client.request({
            'path': 'https://www.googleapis.com/oauth2/v3/userinfo'
        });
        return response.result as UserProfile;
    } catch (error) {
        console.error("Error fetching user profile:", error);
        throw error;
    }
}


/**
 * Finds the data file in the user's appDataFolder, or creates it if it doesn't exist.
 * @returns {Promise<string>} The ID of the file.
 */
async function findOrCreateDataFile(): Promise<string> {
    const response = await gapi.client.drive.files.list({
        q: `name='${DATA_FILE_NAME}'`,
        spaces: 'appDataFolder',
        fields: 'files(id, name)',
    });

    if (response.result.files && response.result.files.length > 0) {
        return response.result.files[0].id!;
    } else {
        const fileMetadata = {
            name: DATA_FILE_NAME,
            parents: ['appDataFolder'],
        };
        const createResponse = await gapi.client.drive.files.create({
            resource: fileMetadata,
            fields: 'id',
        });
        return createResponse.result.id!;
    }
}


/**
 * Loads the user's data from the file in Google Drive.
 * @returns {Promise<UserDataBundle>} The user's data.
 */
export async function loadData(defaultData: UserDataBundle): Promise<UserDataBundle> {
    const fileId = await findOrCreateDataFile();
    const response = await gapi.client.drive.files.get({
        fileId: fileId,
        alt: 'media',
    });

    if (response.body && response.body.length > 0) {
        try {
            return JSON.parse(response.body);
        } catch (e) {
            console.error("Error parsing data from drive, returning default.", e);
            return defaultData;
        }
    }
    
    await saveData(defaultData);
    return defaultData;
}

/**
 * Saves the user's data to the file in Google Drive.
 * @param {UserDataBundle} data The data to save.
 */
export async function saveData(data: UserDataBundle): Promise<void> {
    const fileId = await findOrCreateDataFile();
    
    await gapi.client.request({
        path: `/upload/drive/v3/files/${fileId}`,
        method: 'PATCH',
        params: { uploadType: 'media' },
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
    });
}
