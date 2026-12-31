import {useState} from "react";
import {
    Box,
    Button,
    Card,
    CardContent,
    Dialog,
    DialogActions,
    IconButton,
    DialogContent,
    DialogTitle,
    Stack,
    Switch,
    Tooltip,
    Typography,
} from "@mui/material";
import PictureInPictureAltIcon from "@mui/icons-material/PictureInPictureAlt";
import dayjs from "dayjs";
import type {AxiosError} from "axios";

import type {ClockInAndOutRequest, Session, UpdateSessionRequest} from "@/features/attendance/types.ts";

import {useSessionContext} from "@/features/attendance/SessionContext.tsx";
import {useLabelContext} from "@/features/attendance/LabelContext.tsx";
import {useSessionForm} from "@/features/attendance/useSessionForm.ts";
import {useLiveDuration} from "@/features/attendance/useLiveDuration.ts";
import {useSnackbar} from "@/shared/providers/SnackbarContext.ts";
import {
    requestNotificationPermission,
    useTimeUpNotification
} from "@/shared/hooks/useTimeUpNotification.ts";

import LabelSelect from "@/shared/components/LabelSelect.tsx";
import LabelDialog from "@/shared/components/LabelDialog.tsx";
import ViewEditField from "@/shared/components/ViewEditField.tsx";

import BreakReminderPip, {
    PIP_HEIGHT_COMPACT,
    PIP_HEIGHT_WITH_BUTTON,
} from "@/shared/components/BreakReminderPip.tsx";
import CycleButton from "@/shared/components/CycleButton.tsx";

import {useBreakReminder} from "@/features/attendance/useBreakReminder.ts";
import {useDocumentPip} from "@/shared/hooks/useDocumentPip.ts";

const SHOW_CYCLE_BUTTON_KEY = "tickbun.pip.showCycleButton";

/** Whether the PiP timer window shows the Start / Finish button (default: yes). */
function readShowCycleButton() {
    try {
        return localStorage.getItem(SHOW_CYCLE_BUTTON_KEY) !== "false";
    } catch {
        return true;
    }
}

function writeShowCycleButton(show: boolean) {
    try {
        localStorage.setItem(SHOW_CYCLE_BUTTON_KEY, String(show));
    } catch (error) {
        console.warn("Failed to save PiP button preference:", error);
    }
}

interface Props {
    session: Session | null;
    sessionLoading: boolean;
    clockIn: (data?: ClockInAndOutRequest) => Promise<void>;
    clockOut: (data?: ClockInAndOutRequest) => Promise<void>;
    updateSession: (
        id: number,
        data: UpdateSessionRequest
    ) => Promise<Session>;
}

export default function AttendanceCard(
    {
        session,
        sessionLoading,
        clockIn,
        clockOut,
        updateSession
    }: Props
) {
    const {goDay} = useSessionContext();

    const {
        labels,
        globalLabels,
        sortableLabels,
        setSortableLabels,
        createLabel,
        updateLabel,
        deleteLabel,
        reorderLabels
    } = useLabelContext();

    const {showError, showSuccess} = useSnackbar();

    const [openLabelDialog, setOpenLabelDialog] = useState(false);
    const isActive = Boolean(session);

    const handleError = (err: unknown) => {
        const error =
            err as AxiosError<{
                error?: string;
                description?: string
            }>;

        console.error(error);

        showError(
            error?.response?.data?.description ||
            error?.response?.data?.error ||
            "Something went wrong"
        );
    };

    const {
        labelId,
        setLabelId,
        description,
        setDescription,
        resetForm
    } = useSessionForm(
        session,
        updateSession,
        handleError
    );

    const {
        durationText,
        startLocalTime,
        resetLocalTime
    } = useLiveDuration(session);

    const {
        isTimeUp,
        dismissTimeUp,
        withReminder,
        setWithReminder,
        timeSettingMinutes,
        setTimeSetting,
        startedAt,
        deadline,
        now,
    } = useBreakReminder(session);

    useTimeUpNotification(isTimeUp, timeSettingMinutes);

    const [showCycleButton, setShowCycleButton] = useState(readShowCycleButton);

    const handleShowCycleButtonChange = (show: boolean) => {
        setShowCycleButton(show);
        writeShowCycleButton(show);
    };

    const pip = useDocumentPip({
        width: 300,
        height: showCycleButton ? PIP_HEIGHT_WITH_BUTTON : PIP_HEIGHT_COMPACT,
        title: "TickBun",
    });

    const handleOpenPip = () => {
        if (withReminder) {
            requestNotificationPermission();
        }

        pip.open().catch((error) => {
            console.error("Failed to open timer window:", error);
            showError("Unable to open the timer window");
        });
    };

    const getClockInAndOutRequest = (): ClockInAndOutRequest => {
        const req: ClockInAndOutRequest = {labelId};

        const trimmed = description.trim();

        if (trimmed) {
            req.description = trimmed;
        }

        return req;
    };

    const handleClockIn = async () => {
        if (withReminder) {
            requestNotificationPermission();
        }

        startLocalTime();

        try {
            await clockIn(getClockInAndOutRequest());
            showSuccess("Clock in successful");
        } catch (e) {
            handleError(e);
        }
    };

    const handleClockOut = async () => {
        resetLocalTime();

        try {
            await clockOut(getClockInAndOutRequest());

            resetForm();

            showSuccess("Clock out successful");

            if (session?.workDate) {
                goDay(dayjs(session.workDate));
            }
        } catch (e) {
            handleError(e);
        }
    };

    return (
        <Card>
            <CardContent>
                <Stack spacing={2}>

                    <Box
                        display="flex"
                        justifyContent="space-between"
                        alignItems="center"
                    >
                        <Typography variant="h6">
                            Start Your Cycle
                        </Typography>
                    </Box>

                    <Stack>

                        {/* Break Reminder */}
                        <Box
                            sx={{
                                display: "flex",
                                flexDirection: "column",
                            }}
                        >
                            <Box
                                display="flex"
                                alignItems="center"
                                justifyContent="space-between"
                                sx={{minHeight: 30}}
                            >
                                <Typography
                                    variant="caption"
                                    color="text.secondary"
                                >
                                    {withReminder
                                        ? `Remind me after ${timeSettingMinutes} minutes`
                                        : "Focus without reminder"
                                    }
                                </Typography>
                                <Box display="flex" alignItems="center">
                                    {pip.isSupported && (
                                        <Tooltip
                                            title={pip.pipWindow
                                                ? "Close timer window"
                                                : "Open timer window"}
                                        >
                                            <IconButton
                                                size="small"
                                                color={pip.pipWindow ? "primary" : "default"}
                                                onClick={pip.pipWindow ? pip.close : handleOpenPip}
                                                aria-label={pip.pipWindow
                                                    ? "Close timer window"
                                                    : "Open timer window"}
                                            >
                                                <PictureInPictureAltIcon fontSize="small"/>
                                            </IconButton>
                                        </Tooltip>
                                    )}
                                    <Switch
                                        size="small"
                                        checked={withReminder}
                                        onChange={(event) => {
                                            if (event.target.checked) {
                                                requestNotificationPermission();
                                            }

                                            setWithReminder(
                                                event.target.checked
                                            );
                                        }}
                                        slotProps={{
                                            input: {
                                                "aria-label": "Enable break reminder"
                                            }
                                        }}
                                    />
                                </Box>
                            </Box>
                        </Box>


                        <ViewEditField
                            label="Clock In"
                            value=""
                            isEditing
                            renderEdit={() => (
                                <Typography>
                                    {isActive
                                        ? dayjs(session!.clockIn)
                                            .format("HH:mm:ss")
                                        : "--"}
                                </Typography>
                            )}
                        />


                        <ViewEditField
                            label="Duration"
                            value=""
                            isEditing
                            renderEdit={() => (
                                <Typography>
                                    {isActive
                                        ? durationText
                                        : "--"}
                                </Typography>
                            )}
                        />


                        <ViewEditField
                            label="Label"
                            value=""
                            isEditing
                            renderEdit={() => (
                                <>
                                    <LabelSelect
                                        labels={labels}
                                        size="small"
                                        value={labelId}
                                        onChange={setLabelId}
                                        onManage={() =>
                                            setOpenLabelDialog(true)
                                        }
                                    />

                                    <LabelDialog
                                        open={openLabelDialog}
                                        globalLabels={globalLabels}
                                        sortableLabels={sortableLabels}
                                        setSortableLabels={
                                            setSortableLabels
                                        }
                                        onClose={() =>
                                            setOpenLabelDialog(false)
                                        }
                                        onCreate={createLabel}
                                        onUpdate={updateLabel}
                                        onDelete={deleteLabel}
                                        onReorder={reorderLabels}
                                        onError={handleError}
                                        onSuccess={showSuccess}
                                    />
                                </>
                            )}
                        />


                        <ViewEditField
                            label="Description"
                            value={description}
                            isEditing
                            onChange={setDescription}
                            multiline
                            minRows={2}
                        />

                    </Stack>


                    <Box>
                        <CycleButton
                            isActive={isActive}
                            loading={sessionLoading}
                            onStart={handleClockIn}
                            onFinish={handleClockOut}
                        />
                    </Box>

                </Stack>
            </CardContent>


            {/* Floating timer (Document PiP) */}
            {pip.pipWindow && (
                <BreakReminderPip
                    pipWindow={pip.pipWindow}
                    isActive={isActive}
                    isTimeUp={isTimeUp}
                    withReminder={withReminder}
                    durationMinutes={timeSettingMinutes}
                    startedAt={startedAt}
                    deadline={deadline}
                    now={now}
                    onDurationChange={setTimeSetting}
                    onDismiss={dismissTimeUp}
                    sessionLoading={sessionLoading}
                    onStart={handleClockIn}
                    onFinish={handleClockOut}
                    showCycleButton={showCycleButton}
                    onShowCycleButtonChange={handleShowCycleButtonChange}
                />
            )}

            {/* Time's Up Dialog */}
            <Dialog
                open={isTimeUp}
                onClose={dismissTimeUp}
                aria-labelledby="break-reminder-title"
            >
                <DialogTitle id="break-reminder-title">
                    Time's up! 🎉
                </DialogTitle>

                <DialogContent>
                    <Typography>
                        You've been focusing for{" "}
                        {timeSettingMinutes} minutes.
                        It's time to take a break.
                    </Typography>
                </DialogContent>

                <DialogActions>
                    <Button
                        variant="contained"
                        onClick={dismissTimeUp}
                    >
                        Take a Break
                    </Button>
                </DialogActions>
            </Dialog>

        </Card>
    );
}