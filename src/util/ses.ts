import "server-only";
import { render } from "react-email";
import { SESClient, SendEmailCommand } from "@aws-sdk/client-ses";
import { Project } from "./dataTypes";
import { ProjectWithJudgeFeedback } from "./db/project";
import {
    DevpostEmail,
    DEVPOST_EMAIL_SUBJECT,
    getDevpostEmailText,
} from "./emails/templates/devpost";
import {
    ProjectFeedbackEmail,
    PROJECT_FEEDBACK_EMAIL_SUBJECT,
    getProjectFeedbackEmailText,
} from "./emails/templates/project-feedback";
import {
    TableAssignmentsEmail,
    TABLE_ASSIGNMENTS_EMAIL_SUBJECT,
    getTableAssignmentsEmailText,
} from "./emails/templates/table-assignments";

const FROM_EMAIL = process.env.SES_FROM_EMAIL as string;
const EMAIL_SRC = `UWB Hacks <${FROM_EMAIL}>`;

// TODO: add logging for when emails are sent (shown in dashboard to cross-check when and if emails were sent successfully in or out testing mode)

const TEST_MODE = false;
const TEST_EMAIL = "acmuwbothell@gmail.com"; // TODO: change to real test email during development
const SEND_DELAY_MS = 100;

const ses = new SESClient({
    region: process.env.AWS_REGION as string,
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID as string,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY as string,
    },
});

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// AWS SES email bodies use HTML and a Text fallback for older email clients
// Charset specifies character encoding. Can be changed to support special characters
export type EmailBody = {
    Text: { Data: string; Charset?: string };
    Html?: { Data: string; Charset?: string };
};

// to send an email, there must be a recipient/destination email address (to), email subject,
// and email body sender/source email is not included because we will be sending all emails
// using the same source email: EMAIL_SRC
type SendEmailParams = {
    to: string;
    subject: string;
    body: EmailBody;
};

// Sends an email to 1 recipient using AWS SES
// does not send emails to multiple recipients, to make make error-catching easier
async function sendEmail({
    to,
    subject,
    body,
}: SendEmailParams): Promise<void> {
    const destinationEmail = TEST_MODE ? TEST_EMAIL : to; // send to test email in test mode

    const command = new SendEmailCommand({
        Source: EMAIL_SRC,
        Destination: {
            ToAddresses: [destinationEmail], // SendEmailCommand takes an array of recipient addresses
        },
        Message: {
            Subject: {
                Data: subject,
            },
            Body: body,
        },
    });

    await ses.send(command);
}

// Sends a batch of individual email jobs, each with its own recipient, subject, and body.
async function sendEmailJobBatch(jobs: SendEmailParams[]): Promise<{
    successfulEmails: string[];
    redirectedEmails: string[];
    failedJobs: { job: SendEmailParams; error: unknown }[];
}> {
    const successfulEmails: string[] = [];
    const redirectedEmails: string[] = [];
    const failedJobs: { job: SendEmailParams; error: unknown }[] = [];

    // it's important to send an email to each recipient individually to catch errors in individual send attempts
    for (const job of jobs) {
        try {
            await sendEmail(job);

            if (TEST_MODE) {
                redirectedEmails.push(job.to);
            } else {
                successfulEmails.push(job.to);
            }
        } catch (error) {
            console.error("SES send failed:", job.to, error);
            failedJobs.push({ job, error });
        }
        await delay(SEND_DELAY_MS);
    }
    return { successfulEmails, redirectedEmails, failedJobs };
}

/**
 * Sends a list of individual email jobs (each with its own recipient, subject, and body).
 * Handles the logic for retrying jobs that fail with a real SES error.
 * TEST_MODE redirects are reported separately in `redirectedEmails` and are never retried.
 * @param jobs: SendEmailParams[], the individual emails to send
 */
export async function sendEmailJobs(jobs: SendEmailParams[]): Promise<{
    successfulEmails: string[];
    redirectedEmails: string[];
    failedEmails: { email: string; error: unknown }[];
}> {
    const maxRetryAttempts = 5;
    let retryAttempts = 0;

    const successfulEmails: string[] = [];
    const redirectedEmails: string[] = [];

    const initial = await sendEmailJobBatch(jobs); // attempt sending
    successfulEmails.push(...initial.successfulEmails);
    redirectedEmails.push(...initial.redirectedEmails);
    let failedJobs = initial.failedJobs;

    while (failedJobs.length > 0) {
        // if some emails failed, resend them
        const pending = failedJobs.map((f) => f.job);
        const retry = await sendEmailJobBatch(pending); // resend failed emails
        successfulEmails.push(...retry.successfulEmails);
        redirectedEmails.push(...retry.redirectedEmails);
        failedJobs = retry.failedJobs;

        retryAttempts++;
        if (
            retryAttempts === maxRetryAttempts ||
            failedJobs.length === pending.length
        ) {
            // no retried emails succeeded
            break; // TODO: add logic to handle failed emails (likely requires setting up AWS SES bounce/complaint forwarding)
        }
    }

    const failedEmails = failedJobs.map((f) => ({
        email: f.job.to,
        error: f.error,
    }));

    return { successfulEmails, redirectedEmails, failedEmails };
}

/**
 * Sends Devpost linking emails
 * @param targets: { devpost_email: string; code: string }[], list of devpost email addresses
 *  and codes to send for email-devpost linking
 * @returns list of successful and failed emails, to allow for error handling/resending failed emails
 */
export async function sendDevpostLinkingEmails(
    targets: { devpost_email: string; code: string }[],
) {
    const baseUrl = "https://uwbhacks.com";
    const recipients = TEST_MODE
        ? [{ devpost_email: TEST_EMAIL, code: "123456" }]
        : targets;

    const jobs: SendEmailParams[] = [];
    for (const target of recipients) {
        if (!target.devpost_email || !target.code) {
            console.error(
                "Missing devpost email or code:",
                target.devpost_email,
                target.code,
            );
            continue;
        }

        const link = `${baseUrl}/link-devpost?code=${target.code}`;

        jobs.push({
            to: target.devpost_email,
            subject: DEVPOST_EMAIL_SUBJECT,
            body: {
                Text: {
                    Data: getDevpostEmailText({
                        link,
                        devpostEmail: target.devpost_email,
                    }),
                },
                Html: {
                    Data: await render(
                        DevpostEmail({
                            link,
                            devpostEmail: target.devpost_email,
                        }),
                    ),
                },
            } satisfies EmailBody,
        });
    }

    return sendEmailJobs(jobs);
}

/**
 * Sends table assignment emails to hackathon participants
 * @param projects: Project[], list of projects to send table assignment emails to
 * @returns list of successful and failed emails, to allow for error handling/resending failed emails
 */
export async function sendTableAssignmentEmails(projects: Project[]) {
    // only send 1 project's info in testing mode to avoid spamming test inbox
    const recipientProjects = TEST_MODE ? projects.slice(0, 1) : projects;

    const jobs: SendEmailParams[] = [];
    for (const p of recipientProjects) {
        if (!p.room || !p.tableNum) {
            // don't send an email if the project has no room or table number
            console.error("Missing room or table number:", p.room, p.tableNum);
            continue;
        }

        const destinationEmails = TEST_MODE ? [TEST_EMAIL] : p.userEmails;

        // render once per project - every recipient on the same project gets an identical body
        const body: EmailBody = {
            Text: {
                Data: getTableAssignmentsEmailText({
                    room: p.room,
                    tableNum: p.tableNum.toString(),
                }),
            },
            Html: {
                Data: await render(
                    TableAssignmentsEmail({
                        room: p.room,
                        tableNum: p.tableNum.toString(),
                    }),
                ),
            },
        };

        for (const email of destinationEmails) {
            jobs.push({
                to: email,
                subject: TABLE_ASSIGNMENTS_EMAIL_SUBJECT,
                body,
            });
        }
    }

    return sendEmailJobs(jobs);
}

/**
 * Returns a new array with the items shuffled.
 * @param items - is the array to shuffle (not modified).
 */
function shuffle<T>(items: T[]): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

/**
 * Sends hackathon participants the feedback their judges left after the
 * hackathon concludes. Judge assignments where the judge neither scored any
 * questions nor wrote feedback are dropped entirely. Remaining feedback is
 * anonymized and shuffled so participants cannot map comments back to
 * individual judges.
 * A separate roster of the participating judges is shown at the bottom so
 * participants can reach out to network.
 *
 * @param projectsWithFeedback - is the list of projects paired with their judge assignments.
 */
export async function sendProjectFeedbackEmails(
    projectsWithFeedback: ProjectWithJudgeFeedback[],
) {
    const subject = PROJECT_FEEDBACK_EMAIL_SUBJECT;

    const recipientProjects = TEST_MODE
        ? projectsWithFeedback.slice(0, 3)
        : projectsWithFeedback;

    const jobs: SendEmailParams[] = [];
    const buildFailures: { email: string; error: unknown }[] = [];

    for (const p of recipientProjects) {
        const destinationEmails = TEST_MODE ? [TEST_EMAIL] : p.userEmails;

        try {
            const judgesWithScores = new Set(
                p.judgeScores.map((s) => s.judgeId),
            );

            // Only count judges who actually engaged with the project.
            const participatingJudges = p.judgeAssignments.filter(
                (ja) => judgesWithScores.has(ja.judgeId) || ja.feedback,
            );

            const feedbackItems = shuffle(
                participatingJudges
                    .map((ja) => ja.feedback)
                    .filter((f): f is string => !!f),
            );

            const judgeNames = Array.from(
                new Set(
                    participatingJudges
                        .map((ja) => ja.judgeName?.trim())
                        .filter((n): n is string => !!n),
                ),
            ).sort((a, b) => a.localeCompare(b));

            // Aggregate per-question averages across all judges who scored.
            const scoresByQuestion = new Map<
                number,
                { questionText: string; total: number; count: number }
            >();
            for (const s of p.judgeScores) {
                const entry = scoresByQuestion.get(s.questionId);
                if (entry) {
                    entry.total += s.score;
                    entry.count += 1;
                } else {
                    scoresByQuestion.set(s.questionId, {
                        questionText: s.questionText,
                        total: s.score,
                        count: 1,
                    });
                }
            }
            const questionScores = Array.from(scoresByQuestion.values()).map(
                (q) => ({
                    questionText: q.questionText,
                    averageScore: q.total / q.count,
                }),
            );

            // Nothing to send - skip this project entirely.
            if (questionScores.length === 0 && feedbackItems.length === 0) {
                continue;
            }

            const body: EmailBody = {
                Text: {
                    Data: getProjectFeedbackEmailText({
                        scores: questionScores,
                        feedbackItems,
                        judgeNames,
                    }),
                },
                Html: {
                    Data: await render(
                        ProjectFeedbackEmail({
                            scores: questionScores,
                            feedbackItems,
                            judgeNames,
                        }),
                    ),
                },
            };

            for (const email of destinationEmails) {
                jobs.push({ to: email, subject, body });
            }
        } catch (e) {
            buildFailures.push(
                ...destinationEmails.map((email) => ({
                    email,
                    error: "Unknown (see logs)",
                })),
            );

            console.error(e);
        }
    }

    const { successfulEmails, redirectedEmails, failedEmails } =
        await sendEmailJobs(jobs);

    return {
        allSuccessfulEmails: successfulEmails,
        allRedirectedEmails: redirectedEmails,
        allFailedEmails: [...buildFailures, ...failedEmails],
    };
}
