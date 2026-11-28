import { getQuiz } from "@/server/data/academy/quizzes";
import { errorResponse } from "@/server/http";

// Owner: Wasiq.
/** GET /api/academy/quizzes/mars */
export async function GET(_request: Request, ctx: RouteContext<"/api/academy/quizzes/[topic]">) {
  const { topic } = await ctx.params;
  const quiz = getQuiz(topic);
  if (!quiz) return errorResponse(404, "QUIZ_NOT_FOUND", `There is no quiz for "${topic}" yet.`);

  // Never send grading data to the browser before the quiz is submitted.
  const { questions, ...metadata } = quiz;
  return Response.json({
    ...metadata,
    questions: questions.map(({ question, options }) => ({ question, options })),
  });
}

/** POST /api/academy/quizzes/mars with { answers: [0, 2, 1] } to grade a submission. */
export async function POST(request: Request, ctx: RouteContext<"/api/academy/quizzes/[topic]">) {
  const { topic } = await ctx.params;
  const quiz = getQuiz(topic);
  if (!quiz) return errorResponse(404, "QUIZ_NOT_FOUND", `There is no quiz for "${topic}" yet.`);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_BODY", "Request body must be valid JSON.");
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("answers" in body) ||
    !Array.isArray(body.answers)
  ) {
    return errorResponse(400, "INVALID_ANSWERS", 'Request body must contain an "answers" array.');
  }

  const answers: unknown[] = body.answers;
  if (
    answers.length !== quiz.questions.length ||
    answers.some(
      (answer, index) =>
        !Number.isInteger(answer) ||
        (answer as number) < 0 ||
        (answer as number) >= quiz.questions[index].options.length,
    )
  ) {
    return errorResponse(
      400,
      "INVALID_ANSWERS",
      `Provide one valid option index for each of the ${quiz.questions.length} questions.`,
    );
  }

  const results = quiz.questions.map((question, index) => ({
    question: question.question,
    selectedAnswer: answers[index] as number,
    correctAnswer: question.answer,
    isCorrect: answers[index] === question.answer,
    explanation: question.explanation,
  }));
  const score = results.filter((result) => result.isCorrect).length;

  return Response.json({ score, total: quiz.questions.length, results });
}
