type LGTVResponse<T> = T & {
    returnValue: boolean;
    subscribed?: boolean;
}

interface LGTVApp {
    id: string;
    title: string;
    type: string;
    version: string;
}

interface LGTVForegroundAppInfo {
    appId: string;
    appCategory: string[],
    processId: string;
    windowId: string;
}

interface LGTVVolumeStatus {
    mute: boolean;
    volume: number;
    volumeStatus: {
        volumeLimitable: boolean;
        activeStatus: boolean;
        maxVolume: number;
        ossActivate: boolean;
        volumeLimiter: string;
        soundOutput: string;
        volume: number;
        mode: string;
        externalDeviceControl: boolean;
        muteStatus: boolean;
        volumeSyncable: boolean;
        adjustVolume: boolean;
    }
}