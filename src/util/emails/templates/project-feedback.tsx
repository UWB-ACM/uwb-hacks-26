import {
    Column,
    Heading,
    Hr,
    Link,
    Row,
    Section,
    Text,
} from "react-email";
import { UwbhEmailLayout } from "./uwbh-email-layout";

export type QuestionScore = {
    questionText: string;
    averageScore: number;
};

export type ProjectFeedbackEmailProps = {
    scores: QuestionScore[];
    feedbackItems: string[];
    judgeNames: string[];
};

export const PROJECT_FEEDBACK_EMAIL_SUBJECT =
    "UWB Hacks Project Feedback | UWB Hacks";

const NOMINATION_URL = "https://tinyurl.com/4e6untvf";

const AWARD_CATEGORIES = [
    {
        label: "Academic Club of the Year",
        value: "Association for Computing Machinery",
    },
    {
        label: "Best Event Collaboration",
        value: "UWB Hacks (ACM, ACM-W, BCA, Trickfire Robotics, Inclusive AI, GrayHats)",
    },
    {
        label: "Standout Event of the Year",
        value: "UWB Hacks",
    },
    {
        label: "Legacy Award",
        value: "Association for Computing Machinery",
    },
] as const;

export function ProjectFeedbackEmail({
    scores,
    feedbackItems,
    judgeNames,
}: ProjectFeedbackEmailProps) {
    return (
        <UwbhEmailLayout preview="Your UWB Hacks project feedback is ready">
            <Text style={paragraph}>
                Hello Hacker!
                <br />
                <br />
                Below are your scores and feedback from the judges who reviewed
                your UWB Hacks submission.
            </Text>

            {scores.length > 0 ? (
                <>
                    <Heading as="h3" style={sectionHeading}>
                        Scores
                    </Heading>
                    <Text style={caption}>Averaged across your judges.</Text>
                    <Section>
                        {scores.map((score) => (
                            <Row key={score.questionText}>
                                <Column style={scoreLabel}>
                                    {score.questionText}
                                </Column>
                                <Column style={scoreValue}>
                                    <strong>
                                        {score.averageScore.toFixed(2)}
                                    </strong>
                                </Column>
                            </Row>
                        ))}
                    </Section>
                </>
            ) : null}

            {feedbackItems.length > 0 ? (
                <>
                    <Heading as="h3" style={sectionHeading}>
                        Feedback
                    </Heading>
                    <Section style={callout}>
                        {feedbackItems.map((item, index) => (
                            <Text
                                key={`${index}-${item.slice(0, 24)}`}
                                style={calloutText}
                            >
                                {item}
                            </Text>
                        ))}
                    </Section>
                </>
            ) : null}

            {judgeNames.length > 0 ? (
                <>
                    <Heading as="h3" style={sectionHeading}>
                        Your project was reviewed by
                    </Heading>
                    <Text style={caption}>
                        Comments above are anonymized and shown in random order.
                        Feel free to reach out to network or ask follow-up
                        questions.
                    </Text>
                    {judgeNames.map((name) => (
                        <Text key={name} style={listItem}>
                            • {name}
                        </Text>
                    ))}
                </>
            ) : null}

            <Hr style={divider} />

            <Heading as="h3" style={nominationHeading}>
                <strong>Nominate UWB Hacks and ACM for Club Awards</strong> 🏅
            </Heading>
            <Text style={nominationParagraph}>
                Club awards <strong>close tonight</strong>! They only take a
                minute to fill out, and it really means a lot to us to receive
                your nominations 💜
            </Text>
            <Text style={nominationParagraphTight}>
                ACM and UWB Hacks are running for the following categories:
            </Text>
            {AWARD_CATEGORIES.map((category) => (
                <Text key={category.label} style={listItem}>
                    • <strong>{category.label}</strong>:{" "}
                    <span style={codeChip}>{category.value}</span>
                </Text>
            ))}
            <Text style={nominationParagraphFinal}>
                Click here to submit your nomination:{" "}
                <Link href={NOMINATION_URL} style={linkStyle}>
                    {NOMINATION_URL}
                </Link>
                . Thank you so much for taking the time to support us, and we
                hope you had an amazing time attending our events this year!
            </Text>
        </UwbhEmailLayout>
    );
}

// example preview props for the email
ProjectFeedbackEmail.PreviewProps = {
    scores: [
        { questionText: "Technical execution", averageScore: 8.5 },
        { questionText: "Presentation & demo", averageScore: 7.25 },
        { questionText: "User experience & design", averageScore: 7.25 },
        { questionText: "Innovation & originality", averageScore: 7.25 },
        { questionText: "Impact & real-world viability", averageScore: 7.25 },
    ],
    feedbackItems: [
        "Great demo and clear problem statement.",
        "Consider tightening the scope for the next iteration.",
    ],
    judgeNames: ["Alex Rivera", "Jordan Lee"],
} satisfies ProjectFeedbackEmailProps;

export function getProjectFeedbackEmailText({
    scores,
    feedbackItems,
    judgeNames,
}: ProjectFeedbackEmailProps): string {
    const textScores = scores.length
        ? `Scores (averaged across your judges):\n${scores
              .map(
                  (s) =>
                      `- ${s.questionText}: ${s.averageScore.toFixed(2)}`,
              )
              .join("\n")}\n\n`
        : "";

    const textFeedback = feedbackItems.length
        ? `Feedback:\n${feedbackItems.map((f, i) => `${i + 1}. ${f}`).join("\n\n")}`
        : "";

    const textJudges = judgeNames.length
        ? `\n\nYour project was reviewed by:\n${judgeNames.map((n) => `- ${n}`).join("\n")}`
        : "";

    return `Here is your project feedback:

${textScores}${textFeedback}${textJudges}

---

Nominate UWB Hacks and ACM for Club Awards 🏅

Club awards close tonight! They only take a minute to fill out, and it really means a lot to us to receive your nominations 💜

ACM and UWB Hacks are running for the following categories:
- Academic Club of the Year: Association for Computing Machinery
- Best Event Collaboration: UWB Hacks (ACM, ACM-W, BCA, Trickfire Robotics, Inclusive AI, GrayHats)
- Standout Event of the Year: UWB Hacks
- Legacy Award: Association for Computing Machinery

Click here to submit your nomination: ${NOMINATION_URL}. Thank you so much for taking the time to support us, and we hope you had an amazing time attending our events this year!`;
}

export default ProjectFeedbackEmail;

const fontFamily =
    "'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

const paragraph = {
    fontSize: "16px",
    color: "#444",
    lineHeight: "1.6",
    fontFamily,
};

const sectionHeading = {
    margin: "24px 0 8px",
    fontSize: "16px",
    color: "#111",
    fontFamily,
};

const caption = {
    margin: "0 0 8px",
    fontSize: "13px",
    color: "#777",
    fontFamily,
};

const scoreLabel = {
    padding: "6px 8px 6px 0",
    fontSize: "15px",
    color: "#444",
    lineHeight: "1.5",
    fontFamily,
};

const scoreValue = {
    padding: "6px 0",
    fontSize: "15px",
    color: "#1d4ed8",
    lineHeight: "1.5",
    textAlign: "right" as const,
    whiteSpace: "nowrap" as const,
    fontFamily,
};

const callout = {
    margin: "8px 0 0",
    padding: "16px",
    backgroundColor: "#f0f7ff",
    borderLeft: "4px solid #0a84dc",
};

const calloutText = {
    margin: "0 0 12px",
    fontSize: "16px",
    color: "#1d4ed8",
    lineHeight: "1.5",
    fontFamily,
};

const listItem = {
    margin: "0 0 4px",
    fontSize: "15px",
    color: "#444",
    lineHeight: "1.7",
    fontFamily,
};

const divider = {
    border: "none",
    borderTop: "1px solid #e2e8f0",
    margin: "28px 0",
};

const nominationHeading = {
    margin: "0 0 8px",
    fontSize: "16px",
    color: "#111",
    fontFamily,
};

const nominationParagraph = {
    fontSize: "15px",
    color: "#555",
    lineHeight: "1.6",
    margin: "0 0 12px",
    fontFamily,
};

const nominationParagraphTight = {
    fontSize: "15px",
    color: "#555",
    lineHeight: "1.6",
    margin: "0 0 6px",
    fontFamily,
};

const nominationParagraphFinal = {
    fontSize: "15px",
    color: "#555",
    lineHeight: "1.6",
    margin: 0,
    fontFamily,
};

const codeChip = {
    backgroundColor: "#f1f5f9",
    padding: "1px 6px",
    borderRadius: "4px",
    fontFamily:
        "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
};

const linkStyle = {
    color: "#0a84dc",
};
