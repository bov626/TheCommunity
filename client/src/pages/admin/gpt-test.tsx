import { useState, useRef, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  ThumbsUp,
  ThumbsDown,
  Play,
  Loader2,
  Copy,
  Send,
  CheckCircle2,
  Clock,
  Bot,
  Pause,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import { askClientGPTAnswer, askClientGPTAnswers } from "@/lib/api";

// All 100 questions organized by category
const QUESTIONS = [
  // Category 1: Motivation / Interest
  { id: 1, category: "Motivation", q: "Why are you interested in this role?" },
  { id: 2, category: "Motivation", q: "Why do you want to work for our company?" },
  { id: 3, category: "Motivation", q: "What motivates you to apply for this position?" },
  { id: 4, category: "Motivation", q: "What excites you most about this job opportunity?" },
  { id: 5, category: "Motivation", q: "How does this position align with your career objectives?" },
  { id: 6, category: "Motivation", q: "Why did you apply for this position?" },
  { id: 7, category: "Motivation", q: "Explain in a single sentence why you are the best fit for this role." },
  { id: 8, category: "Motivation", q: "What about this role appeals to you the most?" },
  { id: 9, category: "Motivation", q: "How does this position fit in with your long-term goals?" },
  { id: 10, category: "Motivation", q: "What inspires you about the work we do?" },
  { id: 11, category: "Motivation", q: "How did you hear about this job?" },
  { id: 12, category: "Motivation", q: "What specifically attracted you to this job posting?" },

  // Category 2: Experience / Background
  { id: 13, category: "Experience", q: "Briefly outline your relevant skills and experience." },
  { id: 14, category: "Experience", q: "Describe a recent project or responsibility that best demonstrates your strengths." },
  { id: 15, category: "Experience", q: "What about your current and past work experience makes you a great fit for this role?" },
  { id: 16, category: "Experience", q: "Mention two or three projects you have worked on that are relevant to this position." },
  { id: 17, category: "Experience", q: "What is your strongest technical or functional skill related to this role?" },
  { id: 18, category: "Experience", q: "Describe a recent project or task you are especially proud of. What was your role?" },
  { id: 19, category: "Experience", q: "What makes you a good fit for this position?" },
  { id: 20, category: "Experience", q: "Why do you think you are suitable for this role?" },
  { id: 21, category: "Experience", q: "What specific experience do you have in cloud data platform engineering?" },
  { id: 22, category: "Experience", q: "Describe any positions of responsibility you have held." },
  { id: 23, category: "Experience", q: "What certifications or training programs have you completed relevant to this position?" },
  { id: 24, category: "Experience", q: "Please provide further information in support of your application." },

  // Category 3: Behavioral / STAR
  { id: 25, category: "Behavioral", q: "Tell us about a time when you were part of a team and there was a difference of opinion. What happened, what did you do, and what was the outcome?" },
  { id: 26, category: "Behavioral", q: "Describe a setback in your life and say what you did to overcome it. What lessons did you learn?" },
  { id: 27, category: "Behavioral", q: "Describe a time when you demonstrated creativity in solving a difficult problem." },
  { id: 28, category: "Behavioral", q: "Give an example of when you have worked under pressure." },
  { id: 29, category: "Behavioral", q: "What is your greatest achievement?" },
  { id: 30, category: "Behavioral", q: "What is the biggest challenge you have faced and how did you handle it?" },
  { id: 31, category: "Behavioral", q: "Describe an occasion when you had to communicate complex information to others." },
  { id: 32, category: "Behavioral", q: "Discuss a time when you failed to complete a project by the deadline. What did you learn?" },
  { id: 33, category: "Behavioral", q: "Tell us about a time you had to quickly adjust to changing priorities or demands." },
  { id: 34, category: "Behavioral", q: "Describe a time when a job or task required a great deal of initiative to complete." },
  { id: 35, category: "Behavioral", q: "Give an example of a specific personality trait or strength that helped you overcome a difficult situation." },
  { id: 36, category: "Behavioral", q: "Describe a time you received constructive criticism. How did it help you grow?" },
  { id: 37, category: "Behavioral", q: "What is the biggest mistake you made in your career and how did you handle it?" },
  { id: 38, category: "Behavioral", q: "Tell us about a time you had to work closely with someone whose personality or working style was very different from yours." },
  { id: 39, category: "Behavioral", q: "Describe a time you went above and beyond what was expected of you." },
  { id: 40, category: "Behavioral", q: "Give an example of a time you had to make a decision with limited information. What was the outcome?" },

  // Category 4: Skills / Technical
  { id: 41, category: "Technical", q: "Please highlight key skills relevant to the position, including software proficiency, languages, or technical skills." },
  { id: 42, category: "Technical", q: "List all software you have used that is related to this position." },
  { id: 43, category: "Technical", q: "Do you have experience using Azure data services for data platform engineering? Please describe." },
  { id: 44, category: "Technical", q: "Describe your proficiency in Python and SQL." },
  { id: 45, category: "Technical", q: "What tools, technologies, or methodologies are you most proficient in?" },
  { id: 46, category: "Technical", q: "Can you provide a sample of your work? If so, please share a link or description." },
  { id: 47, category: "Technical", q: "Describe your experience with medallion architecture (Bronze/Silver/Gold layers)." },
  { id: 48, category: "Technical", q: "What does your ideal job role look like in terms of day-to-day responsibilities?" },
  { id: 49, category: "Technical", q: "How do you stay current with the latest tools, trends, and developments in your field?" },
  { id: 50, category: "Technical", q: "On a scale of 1 to 5, how confident are you in performing this job? Please explain your rating." },
  { id: 51, category: "Technical", q: "Describe your experience managing data pipelines and orchestration tools." },
  { id: 52, category: "Technical", q: "What technical or professional skills are you currently working to develop?" },

  // Category 5: Availability / Logistics
  { id: 53, category: "Logistics", q: "When is the earliest you can start working with us?" },
  { id: 54, category: "Logistics", q: "What are your salary expectations?" },
  { id: 55, category: "Logistics", q: "What is your ideal total compensation package (salary + benefits)?" },
  { id: 56, category: "Logistics", q: "Are you willing to relocate? If so, when would you be available?" },
  { id: 57, category: "Logistics", q: "Are you available/willing to travel as needed?" },
  { id: 58, category: "Logistics", q: "What days and times are you available to work during the week?" },
  { id: 59, category: "Logistics", q: "Are you interested in full-time employment, part-time, or either?" },
  { id: 60, category: "Logistics", q: "If you are currently employed, how much notice do you need to give your current employer?" },
  { id: 61, category: "Logistics", q: "This is a remote position. Do you have the necessary setup and environment to work remotely?" },
  { id: 62, category: "Logistics", q: "Are you legally authorized to work in the United States?" },
  { id: 63, category: "Logistics", q: "Do you have any availability constraints we should be aware of? Please describe." },

  // Category 6: Culture Fit
  { id: 64, category: "Culture", q: "Describe your ideal work environment." },
  { id: 65, category: "Culture", q: "What does a respectful workplace look like to you?" },
  { id: 66, category: "Culture", q: "How do you handle working with someone who has an entirely different working style?" },
  { id: 67, category: "Culture", q: "What type of cultural environment helps you to be most productive?" },
  { id: 68, category: "Culture", q: "State some non-negotiable workplace values for you." },
  { id: 69, category: "Culture", q: "Have you ever worked for a company whose values did not align with yours? What happened?" },
  { id: 70, category: "Culture", q: "What is your ideal work culture?" },
  { id: 71, category: "Culture", q: "How do you handle conflict or disagreements in the workplace?" },
  { id: 72, category: "Culture", q: "A client or internal stakeholder is not happy with your work. How do you respond?" },
  { id: 73, category: "Culture", q: "Describe how you would handle a project with limited direction or ambiguous requirements." },
  { id: 74, category: "Culture", q: "What is something outside of your work that you are passionate about?" },

  // Category 7: Career Goals
  { id: 75, category: "Career", q: "Where do you see yourself in 5 years?" },
  { id: 76, category: "Career", q: "What are your short-term and long-term career goals?" },
  { id: 77, category: "Career", q: "How do you see this role contributing to your personal and professional development?" },
  { id: 78, category: "Career", q: "What are your goals for professional development?" },
  { id: 79, category: "Career", q: "How will getting this job help you advance toward your professional development goals?" },
  { id: 80, category: "Career", q: "Share one of the most valuable lessons you have learned in your career so far." },
  { id: 81, category: "Career", q: "What does professional growth and success look like to you?" },

  // Category 8: Company-Specific
  { id: 82, category: "Company", q: "What do you know about our company?" },
  { id: 83, category: "Company", q: "How would you contribute to our company's mission?" },
  { id: 84, category: "Company", q: "Are you familiar with our company and its mission? Please describe what you know." },
  { id: 85, category: "Company", q: "Which of our company's core values resonates with you most, and why?" },
  { id: 86, category: "Company", q: "In your opinion, what is the biggest challenge companies like ours are facing today?" },
  { id: 87, category: "Company", q: "Which company or company leader in our industry inspires you, and why?" },
  { id: 88, category: "Company", q: "What is one recent news headline related to our industry that caught your attention?" },
  { id: 89, category: "Company", q: "If hired, what industry trend would you want to explore or lead an initiative around?" },

  // Category 9: Diversity / Inclusion
  { id: 90, category: "DEI", q: "How have you contributed to diversity, equity, and inclusion in your previous roles?" },
  { id: 91, category: "DEI", q: "What does diversity, equity, inclusion, and belonging mean to you?" },
  { id: 92, category: "DEI", q: "Describe a time you created a welcoming and inclusive environment in your workplace or community." },
  { id: 93, category: "DEI", q: "What unique perspectives or experiences can you bring to this role that will make our team better?" },
  { id: 94, category: "DEI", q: "How do you approach working with people from different backgrounds, cultures, or viewpoints?" },

  // Category 10: Leadership / Teamwork
  { id: 95, category: "Leadership", q: "Describe your leadership style." },
  { id: 96, category: "Leadership", q: "Give an example of how you made a positive contribution to a team and what the outcome was." },
  { id: 97, category: "Leadership", q: "Tell us about a time you took on a leadership role, even though you were not the designated leader." },
  { id: 98, category: "Leadership", q: "How do you motivate others when working on a team project?" },
  { id: 99, category: "Leadership", q: "What would you do if two team members disagreed on an approach to a task?" },
  { id: 100, category: "Leadership", q: "Describe a team experience that you found especially rewarding. What made it successful?" },
];

const CATEGORY_COLORS: Record<string, string> = {
  Motivation: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  Experience: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  Behavioral: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  Technical: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  Logistics: "bg-gray-500/20 text-gray-400 border-gray-500/30",
  Culture: "bg-pink-500/20 text-pink-400 border-pink-500/30",
  Career: "bg-green-500/20 text-green-400 border-green-500/30",
  Company: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  DEI: "bg-indigo-500/20 text-indigo-400 border-indigo-500/30",
  Leadership: "bg-red-500/20 text-red-400 border-red-500/30",
};

interface QAResult {
  questionId: number;
  answer: string;
  rating: "up" | "down" | null;
  comment: string;
  status: "pending" | "loading" | "done" | "error";
  error?: string;
}

const CLIENT_ID = "0bb648f3-8bab-4d94-bc0e-3ba5df4ff617"; // Dimas

export default function GPTTestPage() {
  const [jobDescription, setJobDescription] = useState(DEFAULT_JD);
  const [results, setResults] = useState<Record<number, QAResult>>({});
  const [isRunning, setIsRunning] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const stopRef = useRef(false);
  const [filterCategory, setFilterCategory] = useState<string | "all">("all");
  const [filterRating, setFilterRating] = useState<string | "all">("all");

  // Multi-question test state
  const [multiQuestions, setMultiQuestions] = useState<string[]>([
    "Why are you interested in this role?",
    "Describe a time you led a technical project from start to finish.",
    "What makes you a good fit for our team?",
    "How do you stay current with new technologies?",
  ]);
  const [multiAnswers, setMultiAnswers] = useState<string[]>([]);
  const [multiLoading, setMultiLoading] = useState(false);

  const completed = Object.values(results).filter((r) => r.status === "done").length;
  const rated = Object.values(results).filter((r) => r.rating !== null).length;
  const thumbsUp = Object.values(results).filter((r) => r.rating === "up").length;
  const thumbsDown = Object.values(results).filter((r) => r.rating === "down").length;

  const runAll = useCallback(async () => {
    if (!jobDescription.trim()) {
      toast.error("Please paste a job description first");
      return;
    }

    setIsRunning(true);
    stopRef.current = false;

    for (let i = 0; i < QUESTIONS.length; i++) {
      if (stopRef.current) break;

      const question = QUESTIONS[i];
      // Skip already completed
      if (results[question.id]?.status === "done") continue;

      setCurrentIndex(i);

      setResults((prev) => ({
        ...prev,
        [question.id]: {
          questionId: question.id,
          answer: "",
          rating: null,
          comment: "",
          status: "loading",
        },
      }));

      try {
        const data = await askClientGPTAnswer(
          CLIENT_ID,
          jobDescription,
          question.q,
        );

        setResults((prev) => ({
          ...prev,
          [question.id]: {
            ...prev[question.id],
            answer: data.answer,
            status: "done",
          },
        }));
      } catch (error: any) {
        setResults((prev) => ({
          ...prev,
          [question.id]: {
            ...prev[question.id],
            answer: "",
            status: "error",
            error: error.message || "Failed",
          },
        }));
      }
    }

    setIsRunning(false);
  }, [jobDescription, results]);

  const stopRunning = () => {
    stopRef.current = true;
    setIsRunning(false);
  };

  const setRating = (id: number, rating: "up" | "down") => {
    setResults((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        rating: prev[id]?.rating === rating ? null : rating,
      },
    }));
    // Log for now
    const q = QUESTIONS.find((q) => q.id === id);
    console.log("[GPT Test Feedback]", {
      questionId: id,
      question: q?.q,
      answer: results[id]?.answer,
      rating,
      timestamp: new Date().toISOString(),
    });
  };

  const setComment = (id: number, comment: string) => {
    setResults((prev) => ({
      ...prev,
      [id]: { ...prev[id], comment },
    }));
  };


  const copyAnswer = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied");
  };

  const exportResults = () => {
    const data = QUESTIONS.map((q) => {
      const r = results[q.id];
      return {
        id: q.id,
        category: q.category,
        question: q.q,
        answer: r?.answer || "",
        rating: r?.rating || "",
        comment: r?.comment || "",
      };
    });
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gpt-test-results-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Results exported");
  };

  const filteredQuestions = QUESTIONS.filter((q) => {
    if (filterCategory !== "all" && q.category !== filterCategory) return false;
    if (filterRating === "up" && results[q.id]?.rating !== "up") return false;
    if (filterRating === "down" && results[q.id]?.rating !== "down") return false;
    if (filterRating === "unrated" && results[q.id]?.rating !== null) return false;
    return true;
  });

  const categories = [...new Set(QUESTIONS.map((q) => q.category))];

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
          <Bot className="w-6 h-6" />
          ClientGPT Bulk Test
        </h1>
        <p className="text-muted-foreground mt-1">
          Test 100 application questions against Dimas's profile
        </p>
      </div>

      {/* Job Description */}
      <Card className="bg-[#111] border-white/10">
        <CardContent className="p-4 space-y-3">
          <label className="text-sm font-medium text-white">Job Description</label>
          <Textarea
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            className="min-h-[120px] bg-black/30 border-white/10 text-sm"
            placeholder="Paste job description here..."
          />
        </CardContent>
      </Card>

      {/* Controls */}
      <div className="flex items-center gap-3 flex-wrap">
        {!isRunning ? (
          <Button onClick={runAll} className="bg-green-600 hover:bg-green-700">
            <Play className="w-4 h-4 mr-2" />
            {completed > 0 ? `Resume (${completed}/100 done)` : "Run All 100"}
          </Button>
        ) : (
          <Button onClick={stopRunning} variant="destructive">
            <Pause className="w-4 h-4 mr-2" />
            Stop ({completed}/100)
          </Button>
        )}

        {completed > 0 && (
          <>
            <Button onClick={exportResults} className="bg-[#0077B5] hover:bg-[#006097] text-white">
              Export Results (JSON)
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setResults({});
                setCurrentIndex(0);
              }}
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Reset All
            </Button>
          </>
        )}

        {/* Stats */}
        <div className="flex items-center gap-4 ml-auto text-sm">
          <span className="text-muted-foreground">
            <span className="text-white font-medium">{completed}</span>/100 generated
          </span>
          <span className="text-muted-foreground">
            <span className="text-white font-medium">{rated}</span> rated
          </span>
          {thumbsUp > 0 && (
            <span className="text-green-500 flex items-center gap-1">
              <ThumbsUp className="w-3 h-3" /> {thumbsUp}
            </span>
          )}
          {thumbsDown > 0 && (
            <span className="text-red-500 flex items-center gap-1">
              <ThumbsDown className="w-3 h-3" /> {thumbsDown}
            </span>
          )}
        </div>
      </div>

      {/* Filters */}
      {completed > 0 && (
        <div className="flex gap-2 flex-wrap">
          <Button
            variant={filterCategory === "all" ? "default" : "outline"}
            size="sm"
            onClick={() => setFilterCategory("all")}
          >
            All
          </Button>
          {categories.map((cat) => (
            <Button
              key={cat}
              variant={filterCategory === cat ? "default" : "outline"}
              size="sm"
              onClick={() => setFilterCategory(filterCategory === cat ? "all" : cat)}
            >
              {cat}
            </Button>
          ))}
          <div className="w-px bg-white/10 mx-1" />
          <Button
            variant={filterRating === "up" ? "default" : "outline"}
            size="sm"
            onClick={() => setFilterRating(filterRating === "up" ? "all" : "up")}
            className={filterRating === "up" ? "bg-green-600" : ""}
          >
            <ThumbsUp className="w-3 h-3 mr-1" /> Good
          </Button>
          <Button
            variant={filterRating === "down" ? "default" : "outline"}
            size="sm"
            onClick={() => setFilterRating(filterRating === "down" ? "all" : "down")}
            className={filterRating === "down" ? "bg-red-600" : ""}
          >
            <ThumbsDown className="w-3 h-3 mr-1" /> Bad
          </Button>
          <Button
            variant={filterRating === "unrated" ? "default" : "outline"}
            size="sm"
            onClick={() => setFilterRating(filterRating === "unrated" ? "all" : "unrated")}
          >
            Unrated
          </Button>
        </div>
      )}

      {/* Multi-Question Test */}
      <Card className="bg-[#111] border-white/10 border-l-2 border-l-[#0077B5]">
        <CardContent className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Bot className="w-4 h-4 text-[#0077B5]" />
              Multi-Question Test (same application)
            </h2>
            <Button
              size="sm"
              className="bg-[#0077B5] hover:bg-[#006097]"
              disabled={multiLoading || multiQuestions.filter(q => q.trim()).length < 2}
              onClick={async () => {
                const qs = multiQuestions.filter(q => q.trim());
                if (qs.length < 2) { toast.error("Need at least 2 questions"); return; }
                setMultiLoading(true);
                setMultiAnswers([]);
                try {
                  const data = await askClientGPTAnswers(CLIENT_ID, jobDescription, qs);
                  setMultiAnswers(data.answers);
                } catch (err: any) {
                  toast.error(err.message || "Failed");
                } finally {
                  setMultiLoading(false);
                }
              }}
            >
              {multiLoading ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Play className="w-4 h-4 mr-1" />}
              Generate {multiQuestions.filter(q => q.trim()).length} Answers
            </Button>
          </div>

          {multiQuestions.map((q, i) => (
            <div key={i} className="flex gap-2 items-start">
              <span className="text-xs font-mono text-muted-foreground mt-2.5 w-4 text-right shrink-0">{i + 1}</span>
              <Input
                value={q}
                onChange={(e) => {
                  const next = [...multiQuestions];
                  next[i] = e.target.value;
                  setMultiQuestions(next);
                }}
                placeholder={`Question ${i + 1}...`}
                className="text-sm bg-black/30 border-white/10"
              />
              {multiQuestions.length > 2 && (
                <Button variant="ghost" size="sm" className="h-9 px-2 text-muted-foreground" onClick={() => setMultiQuestions(multiQuestions.filter((_, j) => j !== i))}>
                  ×
                </Button>
              )}
            </div>
          ))}

          {multiQuestions.length < 8 && (
            <Button variant="outline" size="sm" onClick={() => setMultiQuestions([...multiQuestions, ""])}>
              + Add Question
            </Button>
          )}

          {multiAnswers.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-white/10">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Answers (check for variety)</p>
              {multiAnswers.map((answer, i) => (
                <div key={i} className="space-y-1">
                  <p className="text-xs text-muted-foreground pl-6">Q{i + 1}: {multiQuestions.filter(q => q.trim())[i]}</p>
                  <div className="flex gap-2 items-start">
                    <span className="text-xs font-mono text-[#0077B5] mt-1 w-4 text-right shrink-0">A{i + 1}</span>
                    <div className="flex-1 bg-white/5 p-3 rounded-lg">
                      <p className="text-sm whitespace-pre-wrap text-gray-300">{answer}</p>
                    </div>
                    <Button variant="ghost" size="sm" className="h-8 text-muted-foreground shrink-0" onClick={() => { navigator.clipboard.writeText(answer); toast.success("Copied"); }}>
                      <Copy className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Q&A Cards */}
      <div className="space-y-3">
        {filteredQuestions.map((question) => {
          const r = results[question.id];
          const isDone = r?.status === "done";
          const isLoading = r?.status === "loading";
          const isError = r?.status === "error";

          return (
            <Card
              key={question.id}
              className={`bg-[#111] border-white/10 ${
                r?.rating === "up"
                  ? "border-l-2 border-l-green-500"
                  : r?.rating === "down"
                    ? "border-l-2 border-l-red-500"
                    : ""
              }`}
            >
              <CardContent className="p-4 space-y-3">
                {/* Question header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1">
                    <span className="text-xs font-mono text-muted-foreground mt-1 w-6 text-right shrink-0">
                      {question.id}
                    </span>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-white">{question.q}</p>
                    </div>
                  </div>
                  <Badge variant="outline" className={CATEGORY_COLORS[question.category] || ""}>
                    {question.category}
                  </Badge>
                </div>

                {/* Loading state */}
                {isLoading && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground pl-9">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Generating...
                  </div>
                )}

                {/* Error state */}
                {isError && (
                  <div className="text-sm text-red-400 bg-red-500/10 p-3 rounded pl-9">
                    {r.error}
                  </div>
                )}

                {/* Answer */}
                {isDone && r.answer && (
                  <div className="pl-9 space-y-2">
                    <div className="bg-white/5 p-3 rounded-lg">
                      <p className="text-sm whitespace-pre-wrap text-gray-300">{r.answer}</p>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        className={`h-8 ${r.rating === "up" ? "text-green-500 bg-green-500/10" : "text-muted-foreground"}`}
                        onClick={() => setRating(question.id, "up")}
                      >
                        <ThumbsUp className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className={`h-8 ${r.rating === "down" ? "text-red-500 bg-red-500/10" : "text-muted-foreground"}`}
                        onClick={() => setRating(question.id, "down")}
                      >
                        <ThumbsDown className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 text-muted-foreground"
                        onClick={() => copyAnswer(r.answer)}
                      >
                        <Copy className="w-4 h-4 mr-1" />
                        Copy
                      </Button>

                      <div className="flex-1 ml-2">
                        <Input
                          placeholder="Add a note..."
                          value={r.comment}
                          onChange={(e) => setComment(question.id, e.target.value)}
                          className="h-8 text-xs bg-black/30 border-white/10"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

// Default JD pre-loaded
const DEFAULT_JD = `Senior Data Platform Engineer to lead the evolution of our cloud-based data ecosystem across multiple business units. This role combines hands-on engineering with architectural guidance, governance leadership, and cross-functional collaboration. The ideal candidate brings deep experience with modern data engineering practices, including medallion architecture, and plays a key role in shaping the long-term direction of our data platform.

Key Responsibilities:
Solution Design and Development: Lead the design, development, and enhancement of a modern cloud data platform that delivers secure, high-quality, analytics-ready data. Champion the use of medallion architecture (Bronze/Silver/Gold) to structure ingestion, refinement, and consumption layers for scalability and maintainability.

Medallion Architecture & Data Quality Strategy: Define best practices for Bronze-layer ingestion, ensuring lineage, traceability, and auditability. Establish Silver-layer refinement standards for cleansing, harmonization, and schema consistency. Oversee the creation of Gold-layer curated datasets optimized for reporting, analytics, and self-service.

Data Integration & Engineering Oversight: Lead integration efforts across diverse data sources, including APIs, cloud applications, and on-premise systems. Mentor team members on data engineering patterns, performance optimization, and scalable design.

Security, Governance & Compliance Leadership: Partner with Cyber Security, Compliance, and Legal teams to ensure adherence to data residency, privacy, and security requirements.

DevOps & Deployment Automation Leadership: Lead the design and maintenance of CI/CD pipelines to ensure consistent, automated deployments across environments.

Cross-Functional & Strategic Collaboration: Represent the data platform in change management forums, assessing the impact of IT initiatives and aligning platform strategy with organizational goals.

Qualifications: 10+ years of hands-on experience working as a Data Engineer in Azure. Expert understanding of Microsoft 365 services and Azure. Expert level of Dataverse. Expert level data modeling and database concepts. Expert with programming languages such as T-SQL, Python or R. Expert knowledge of cloud computing concepts. Expert understanding of Application Lifecycle Management principles. Expert experience designing and developing data warehouse solutions. Experience with Microsoft Fabric Lakehouse and Data Warehouses.

Columbia Forest Products is North America's largest manufacturer of hardwood plywood and hardwood veneer products. Columbia's decorative interior veneers and panels are used in high-end cabinetry, fine furniture, architectural millwork and commercial fixtures. Columbia Forest Products is an employee-owned company that has a wide array of benefits: Employee Stock Ownership Plan (ESOP), 401K, Medical, Dental, Vision, and Life Insurance. Our Core Values: Customer Service Above all Else, We Are Family, Share the Success and Absolute Integrity.`;
