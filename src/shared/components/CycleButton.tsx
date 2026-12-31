import {Button, CircularProgress} from "@mui/material";

interface Props {
    isActive: boolean;
    loading: boolean;
    onStart: () => void;
    onFinish: () => void;
}

/**
 * Start / Finish button for a work cycle (clock in / clock out).
 * Shared by the attendance card and the PiP timer window.
 */
export default function CycleButton({isActive, loading, onStart, onFinish}: Props) {
    return (
        <Button
            fullWidth
            variant="contained"
            color={isActive ? "secondary" : "primary"}
            onClick={isActive ? onFinish : onStart}
            disabled={loading}
        >
            {loading && (
                <CircularProgress
                    size={20}
                    sx={{mr: 1}}
                />
            )}

            {isActive ? "Finish" : "Start"}
        </Button>
    );
}
