import { Heading, Section, Text } from "react-email";
import { UwbhEmailLayout } from "./uwbh-email-layout";

export type TableAssignmentsEmailProps = {
    room: string;
    tableNum: string;
};

export const TABLE_ASSIGNMENTS_EMAIL_SUBJECT =
    "[URGENT] UWB Hacks Presentation Location | UWB Hacks";

export function TableAssignmentsEmail({
    room,
    tableNum,
}: TableAssignmentsEmailProps) {
    return (
        <UwbhEmailLayout preview={`Present at ${room}, table ${tableNum}`}>
            <Heading as="h2" style={title}>
                Your <strong>Official</strong> Presentation Details are Ready
            </Heading>
            <Text style={paragraph}>Hello Hacker!</Text>
            <Section style={callout}>
                <Text style={calloutText}>
                    Your project will present in the following location:
                    <br />
                    {room} at table {tableNum}
                </Text>
            </Section>
            <Text style={paragraph}>
                Please arrive at your assigned table at least 10 minutes early.
            </Text>
            <Text style={paragraph}>
                If you have any issues finding your location, please contact a
                UWB Hacks staff member.
            </Text>
        </UwbhEmailLayout>
    );
}

TableAssignmentsEmail.PreviewProps = {
    room: "ARC",
    tableNum: "12",
} satisfies TableAssignmentsEmailProps;

export function getTableAssignmentsEmailText({
    room,
    tableNum,
}: TableAssignmentsEmailProps): string {
    return `Your team will present at ${room} at table ${tableNum}`;
}

export default TableAssignmentsEmail;

const fontFamily =
    "'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

const title = {
    margin: "0 0 10px",
    fontSize: "18px",
    color: "#111",
    fontFamily,
};

const paragraph = {
    fontSize: "16px",
    color: "#555",
    lineHeight: "1.6",
    fontFamily,
};

const callout = {
    margin: "20px 0",
    padding: "16px",
    backgroundColor: "#f0f7ff",
    borderLeft: "4px solid #0a84dc",
};

const calloutText = {
    margin: 0,
    fontSize: "16px",
    color: "#1d4ed8",
    lineHeight: "1.5",
    fontFamily,
};
