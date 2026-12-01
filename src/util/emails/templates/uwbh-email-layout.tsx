import {
    Body,
    Container,
    Head,
    Heading,
    Html,
    Preview,
    Section,
    Text,
} from "react-email";
import type { ReactNode } from "react";

type UwbhEmailLayoutProps = {
    preview: string;
    children: ReactNode;
};

const fontFamily = "'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

// email layout used for all emails
// @param preview: the text that appears in the React Email preview
// @param children: the content of the email shown to the recipient
export function UwbhEmailLayout({ preview, children }: UwbhEmailLayoutProps) {
    return (
        <Html>
            <Head />
            <Preview>{preview}</Preview>
            <Body style={body}>
                <Container style={outer}>
                    <Container style={card}>
                        <Section style={header}>
                            <Heading as="h1" style={brand}>
                                UWB HACKS 2026 {/*TODO: Update year + tagline*/}
                            </Heading>
                            <Text style={tagline}>The Future</Text>
                        </Section>
                        <Section style={content}>{children}</Section>
                    </Container>
                    <Text style={footer}>
                        &copy; {new Date().getFullYear()} UWB Hacks. All rights
                        reserved.
                    </Text>
                </Container>
            </Body>
        </Html>
    );
}

// style objects to keep email layout readable
const body = {
    margin: 0,
    padding: 0,
    backgroundColor: "#f4f8fe",
    fontFamily,
} as const;

const outer = {
    backgroundColor: "#f4f8fe",
    padding: "40px 20px",
    maxWidth: "600px",
} as const;

const card = {
    backgroundColor: "#ffffff",
    borderRadius: "12px",
    overflow: "hidden" as const,
    boxShadow: "0 4px 6px rgba(0, 0, 0, 0.05)",
    maxWidth: "100%",
};

const header = {
    backgroundColor: "#0a84dc",
    padding: "40px 20px",
    textAlign: "center" as const,
};

const brand = {
    color: "#ffffff",
    margin: 0,
    fontSize: "28px",
    fontWeight: 800,
    letterSpacing: "1px",
    fontFamily,
};

const tagline = {
    color: "#84c6ff",
    fontSize: "16px",
    margin: "8px 0 0 0",
    fontWeight: 500,
    textTransform: "uppercase" as const,
    letterSpacing: "2px",
    fontFamily,
};

const content = {
    padding: "32px",
};

const footer = {
    color: "#a0aec0",
    fontSize: "12px",
    textAlign: "center" as const,
    marginTop: "20px",
    fontFamily,
};
