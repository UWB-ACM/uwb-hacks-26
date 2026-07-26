import { Heading, Link, Text } from "react-email";
import { UwbhEmailLayout } from "./uwbh-email-layout";

export type DevpostEmailProps = {
    devpostEmail: string;
    link: string;
};

export const DEVPOST_EMAIL_SUBJECT =
    "Action Required: Link your Devpost Account | UWB Hacks";

export function DevpostEmail({ devpostEmail, link }: DevpostEmailProps) {
    return (
        <UwbhEmailLayout preview="Link your Devpost account to UWB Hacks">
            <Heading as="h2" style={title}>
                Link your Devpost Account
            </Heading>
            <Text style={paragraph}>
                We noticed you registered on Devpost using:{" "}
                <strong>{devpostEmail}</strong>
            </Text>
            <Text style={paragraph}>
                Your Devpost account has not been linked to your UWB Hacks
                portal yet.
            </Text>
            <Text style={paragraph}>
                <Link href={link} style={cta}>
                    Link Accounts Now
                </Link>
            </Text>
            <Text style={paragraph}>
                If the button doesn&apos;t work:
                <br />
                <Link href={link} style={linkStyle}>
                    {link}
                </Link>
            </Text>
            <Text style={muted}>
                To ensure your team receives judging alerts, please link your
                accounts.
            </Text>
        </UwbhEmailLayout>
    );
}

DevpostEmail.PreviewProps = {
    devpostEmail: "hacker@example.com",
    link: "https://uwbhacks.com/link-devpost?code=123456",
} satisfies DevpostEmailProps;

export function getDevpostEmailText({
    devpostEmail,
    link,
}: DevpostEmailProps): string {
    return `Please link your Devpost account (${devpostEmail}) here: ${link}\n\nTo ensure your team receives judging alerts.`;
}

export default DevpostEmail;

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
    color: "#444",
    lineHeight: "1.6",
    fontFamily,
};

const muted = {
    fontSize: "14px",
    color: "#555",
    lineHeight: "1.6",
    fontFamily,
};

const cta = {
    color: "#0a84dc",
    fontSize: "16px",
    fontWeight: 700,
    fontFamily,
};

const linkStyle = {
    color: "#0a84dc",
    fontFamily,
};
