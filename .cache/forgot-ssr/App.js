import { useEffect, useRef, useState } from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
//#region src/study-groups.js
var COURSES = [
	{
		code: "CSE115",
		name: "Introduction to Computer Science I"
	},
	{
		code: "CSE116",
		name: "Introduction to Computer Science II"
	},
	{
		code: "CSE191",
		name: "Discrete Structures"
	},
	{
		code: "CSE220",
		name: "Systems Programming"
	},
	{
		code: "CSE250",
		name: "Data Structures"
	},
	{
		code: "CSE312",
		name: "Web Applications"
	},
	{
		code: "CSE331",
		name: "Algorithms and Complexity"
	},
	{
		code: "CSE341",
		name: "Computer Organization"
	},
	{
		code: "CSE421",
		name: "Introduction to Operating Systems"
	},
	{
		code: "CSE442",
		name: "Software Engineering"
	}
];
var EMPTY_GROUP = {
	group_name: "",
	course_code: "",
	group_size: "6",
	description: "",
	meeting_date: "",
	start_time: "",
	location: "",
	visibility: "public"
};
var buildEnvironment = {
	"BASE_URL": "/",
	"DEV": false,
	"MODE": "production",
	"PROD": true,
	"SSR": true
};
var apiBase = (buildEnvironment.VITE_API_BASE_URL || buildEnvironment.BASE_URL || "/").replace(/\/$/, "");
function normalizeDate(value) {
	const trimmed = value.trim();
	if (!trimmed) return "";
	const match = /^(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})$/.exec(trimmed);
	const iso = match ? `${match[3]}-${match[1].padStart(2, "0")}-${match[2].padStart(2, "0")}` : trimmed;
	if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
	const date = /* @__PURE__ */ new Date(`${iso}T12:00:00Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === iso && Number(iso.slice(0, 4)) >= 1e3 ? iso : null;
}
function normalizeTime(value) {
	const trimmed = value.trim();
	if (!trimmed) return "";
	const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(trimmed);
	if (!match || Number(match[2]) > 59) return null;
	let hour = Number(match[1]);
	if (match[3]) {
		if (hour < 1 || hour > 12) return null;
		hour = hour % 12 + (match[3].toUpperCase() === "PM" ? 12 : 0);
	} else if (hour > 23) return null;
	return `${String(hour).padStart(2, "0")}:${match[2]}`;
}
function validateGroup(form) {
	const errors = {};
	if (!form.group_name.trim()) errors.group_name = "Group name is required.";
	else if ([...form.group_name.trim()].length > 120) errors.group_name = "Group name must be 120 characters or fewer.";
	if (!COURSES.some((course) => course.code === form.course_code)) errors.course_code = "Please select a valid class.";
	const size = Number(form.group_size);
	if (!Number.isInteger(size) || size < 2 || size > 100) errors.group_size = "Group size must be a whole number between 2 and 100.";
	if (normalizeDate(form.meeting_date) === null) errors.meeting_date = "Choose a valid meeting date.";
	if (normalizeTime(form.start_time) === null) errors.start_time = "Enter a valid time, such as 7:00 PM.";
	return errors;
}
function groupPayload(form) {
	const payload = {
		group_name: form.group_name.trim(),
		course_code: form.course_code,
		group_size: Number(form.group_size)
	};
	if (form.description.trim()) payload.description = form.description.trim();
	if (form.meeting_date.trim()) payload.meeting_date = normalizeDate(form.meeting_date);
	if (form.start_time.trim()) payload.start_time = normalizeTime(form.start_time);
	if (form.location.trim()) payload.location = form.location.trim();
	if (form.visibility === "private") payload.visibility = "private";
	return payload;
}
function authHeaders() {
	const token = window.sessionStorage.getItem("auth_token") || window.localStorage.getItem("auth_token");
	return token ? { auth_token: token } : {};
}
async function readResponse(response, unauthorizedMessage = "Please log in to create a study group.") {
	let data;
	try {
		data = await response.json();
	} catch {
		throw new Error("The study group service is unavailable. Please try again later.");
	}
	if (data === null || typeof data !== "object" || Array.isArray(data)) throw new Error("The study group service is unavailable. Please try again later.");
	if (!response.ok) {
		if (response.status === 401) throw new Error(unauthorizedMessage);
		throw new Error(data.error || "Something went wrong. Please try again.");
	}
	return data;
}
async function createStudyGroup(form) {
	const validationErrors = validateGroup(form);
	if (Object.keys(validationErrors).length) throw new Error(Object.values(validationErrors)[0]);
	const payload = groupPayload(form);
	let response;
	try {
		response = await fetch(`${apiBase}/study-groups/create`, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				...authHeaders()
			},
			credentials: "include",
			body: JSON.stringify(payload)
		});
	} catch {
		throw new Error("Could not connect. Check your connection and try again.");
	}
	const data = await readResponse(response);
	if (!Number.isInteger(data.group_id) || data.group_id < 1) throw new Error("The server did not confirm group creation. Please check your groups before trying again.");
	return {
		...payload,
		visibility: form.visibility,
		group_id: data.group_id,
		member_count: 1
	};
}
async function getStudyGroups(signal) {
	let response;
	try {
		response = await fetch(`${apiBase}/api/study_groups.php?action=list`, {
			headers: authHeaders(),
			credentials: "include",
			signal
		});
	} catch (error) {
		if (error.name === "AbortError") throw error;
		throw new Error("Could not load study groups. Check your connection and try again.");
	}
	const data = await readResponse(response, "Your session has expired. Please log in again.");
	if (!Array.isArray(data.groups)) throw new Error("Could not load study groups. Please try again later.");
	return data.groups;
}
//#endregion
//#region src/ForgotPassword.jsx
var appPath$1 = (path) => `/${path}`;
function FeatureIcon({ type }) {
	return /* @__PURE__ */ jsxs("svg", {
		className: "learning-icon",
		viewBox: "0 0 56 56",
		fill: "none",
		"aria-hidden": "true",
		children: [
			/* @__PURE__ */ jsxs("defs", { children: [/* @__PURE__ */ jsxs("linearGradient", {
				id: `tile-${type}`,
				x1: "8",
				y1: "1",
				x2: "47",
				y2: "56",
				gradientUnits: "userSpaceOnUse",
				children: [/* @__PURE__ */ jsx("stop", { stopColor: type === "notes" ? "#C7B8FF" : "#F2EDFF" }), /* @__PURE__ */ jsx("stop", {
					offset: "1",
					stopColor: type === "notes" ? "#7655FF" : "#BCA7FF"
				})]
			}), /* @__PURE__ */ jsxs("linearGradient", {
				id: `ink-${type}`,
				x1: "16",
				y1: "17",
				x2: "39",
				y2: "44",
				gradientUnits: "userSpaceOnUse",
				children: [/* @__PURE__ */ jsx("stop", { stopColor: "#A68BFF" }), /* @__PURE__ */ jsx("stop", {
					offset: "1",
					stopColor: "#6441F5"
				})]
			})] }),
			/* @__PURE__ */ jsx("rect", {
				x: "2",
				y: "2",
				width: "52",
				height: "52",
				rx: "13",
				fill: `url(#tile-${type})`
			}),
			type === "notes" && /* @__PURE__ */ jsxs(Fragment, { children: [
				/* @__PURE__ */ jsx("path", {
					d: "M18 12h17l8 8v24H18a3 3 0 0 1-3-3V15a3 3 0 0 1 3-3Z",
					fill: "#A18AFF"
				}),
				/* @__PURE__ */ jsx("path", {
					d: "M18 11h15l8 8v21a3 3 0 0 1-3 3H18a3 3 0 0 1-3-3V14a3 3 0 0 1 3-3Z",
					fill: "white"
				}),
				/* @__PURE__ */ jsx("path", {
					d: "M33 11v8h8",
					fill: "#DAD0FF"
				}),
				/* @__PURE__ */ jsx("path", {
					d: "M21 24h13M21 29h13M21 34h8",
					stroke: "#A78AFF",
					strokeWidth: "2.5",
					strokeLinecap: "round"
				})
			] }),
			type === "quizzes" && /* @__PURE__ */ jsxs("g", {
				fill: "url(#ink-quizzes)",
				children: [
					/* @__PURE__ */ jsx("rect", {
						x: "13",
						y: "30",
						width: "9",
						height: "14",
						rx: "2.5"
					}),
					/* @__PURE__ */ jsx("rect", {
						x: "24",
						y: "22",
						width: "9",
						height: "22",
						rx: "2.5"
					}),
					/* @__PURE__ */ jsx("rect", {
						x: "35",
						y: "15",
						width: "9",
						height: "29",
						rx: "2.5"
					}),
					/* @__PURE__ */ jsx("path", {
						d: "M39 17h2v25h-2Z",
						fill: "#5F3AEA"
					})
				]
			}),
			type === "calendar" && /* @__PURE__ */ jsxs(Fragment, { children: [
				/* @__PURE__ */ jsx("rect", {
					x: "11",
					y: "12",
					width: "35",
					height: "33",
					rx: "5",
					fill: "url(#ink-calendar)"
				}),
				/* @__PURE__ */ jsx("path", {
					d: "M11 23h35v17a5 5 0 0 1-5 5H16a5 5 0 0 1-5-5V23Z",
					fill: "white"
				}),
				/* @__PURE__ */ jsx("path", {
					d: "M20 10v8M37 10v8",
					stroke: "#7651EF",
					strokeWidth: "4",
					strokeLinecap: "round"
				}),
				/* @__PURE__ */ jsxs("g", {
					fill: "#9069FA",
					children: [
						/* @__PURE__ */ jsx("rect", {
							x: "17",
							y: "28",
							width: "5",
							height: "5",
							rx: "1"
						}),
						/* @__PURE__ */ jsx("rect", {
							x: "26",
							y: "28",
							width: "5",
							height: "5",
							rx: "1"
						}),
						/* @__PURE__ */ jsx("rect", {
							x: "35",
							y: "28",
							width: "5",
							height: "5",
							rx: "1"
						}),
						/* @__PURE__ */ jsx("rect", {
							x: "17",
							y: "36",
							width: "5",
							height: "5",
							rx: "1"
						}),
						/* @__PURE__ */ jsx("rect", {
							x: "26",
							y: "36",
							width: "5",
							height: "5",
							rx: "1"
						}),
						/* @__PURE__ */ jsx("rect", {
							x: "35",
							y: "36",
							width: "5",
							height: "5",
							rx: "1"
						})
					]
				})
			] })
		]
	});
}
var features = [
	{
		type: "notes",
		title: "Take notes",
		description: "Keep all your notes in one place."
	},
	{
		type: "quizzes",
		title: "Create quizzes",
		description: "Turn your notes into practice questions."
	},
	{
		type: "calendar",
		title: "Stay organized",
		description: "Manage your classes and schedule."
	}
];
function ForgotPassword() {
	const [email, setEmail] = useState("");
	const [error, setError] = useState("");
	const [status, setStatus] = useState("");
	const emailInput = useRef(null);
	function submit(event) {
		event.preventDefault();
		setStatus("");
		if (!email.trim()) {
			setError("Please enter your email address.");
			emailInput.current?.focus();
			return;
		}
		if (emailInput.current.validity.typeMismatch) {
			setError("Please enter a valid email address.");
			emailInput.current?.focus();
			return;
		}
		setError("");
		setStatus("Password reset email is not available yet. Please contact support for help accessing your account.");
	}
	return /* @__PURE__ */ jsxs("div", {
		className: "forgot-page",
		children: [
			/* @__PURE__ */ jsx("a", {
				className: "skip-link",
				href: "#forgot-content",
				children: "Skip to content"
			}),
			/* @__PURE__ */ jsx("header", {
				className: "forgot-header",
				children: /* @__PURE__ */ jsxs("div", {
					className: "forgot-header-inner",
					children: [/* @__PURE__ */ jsx("a", {
						className: "forgot-brand",
						href: appPath$1(""),
						"aria-label": "Learnify home",
						children: /* @__PURE__ */ jsx("img", {
							src: appPath$1("learnify-logo.svg"),
							alt: "Learnify",
							width: "136",
							height: "38"
						})
					}), /* @__PURE__ */ jsxs("nav", {
						className: "forgot-nav",
						"aria-label": "Main navigation",
						children: [/* @__PURE__ */ jsx("a", {
							href: appPath$1("about"),
							children: "About"
						}), /* @__PURE__ */ jsx("a", {
							href: appPath$1("contact"),
							children: "Contact"
						})]
					})]
				})
			}),
			/* @__PURE__ */ jsx("main", {
				className: "forgot-main",
				id: "forgot-content",
				children: /* @__PURE__ */ jsxs("div", {
					className: "forgot-layout",
					children: [/* @__PURE__ */ jsxs("section", {
						className: "learning-intro",
						"aria-labelledby": "learning-title",
						children: [
							/* @__PURE__ */ jsx("p", {
								className: "learning-eyebrow",
								children: "JOIN LEARNIFY"
							}),
							/* @__PURE__ */ jsxs("h1", {
								id: "learning-title",
								children: [
									"Start learning",
									/* @__PURE__ */ jsx("br", {}),
									"smarter today"
								]
							}),
							/* @__PURE__ */ jsxs("p", {
								className: "learning-description",
								children: [
									"Create an account to save your notes, create",
									/* @__PURE__ */ jsx("br", { className: "intro-break" }),
									" quizzes and stay organized."
								]
							}),
							/* @__PURE__ */ jsx("ul", {
								className: "learning-features",
								children: features.map((feature) => /* @__PURE__ */ jsxs("li", { children: [/* @__PURE__ */ jsx(FeatureIcon, { type: feature.type }), /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h2", { children: feature.title }), /* @__PURE__ */ jsx("p", { children: feature.description })] })] }, feature.type))
							})
						]
					}), /* @__PURE__ */ jsxs("section", {
						className: "forgot-card",
						"aria-labelledby": "forgot-title",
						children: [
							/* @__PURE__ */ jsx("h2", {
								id: "forgot-title",
								children: "Forgot Password"
							}),
							/* @__PURE__ */ jsx("p", {
								className: "forgot-description",
								children: "Enter your account email and we'll send you a reset link."
							}),
							/* @__PURE__ */ jsxs("form", {
								className: "forgot-form",
								onSubmit: submit,
								noValidate: true,
								children: [
									/* @__PURE__ */ jsx("label", {
										htmlFor: "reset-email",
										children: "Email:"
									}),
									/* @__PURE__ */ jsxs("div", {
										className: `forgot-email-field${error ? " has-error" : ""}`,
										children: [/* @__PURE__ */ jsx("span", {
											className: "forgot-envelope",
											"aria-hidden": "true",
											children: "✉"
										}), /* @__PURE__ */ jsx("input", {
											ref: emailInput,
											id: "reset-email",
											name: "email",
											type: "email",
											autoComplete: "email",
											inputMode: "email",
											placeholder: "you@example.edu",
											required: true,
											value: email,
											"aria-invalid": Boolean(error),
											"aria-describedby": error ? "reset-error" : void 0,
											onChange: (event) => {
												setEmail(event.target.value);
												setError("");
												setStatus("");
											}
										})]
									}),
									error && /* @__PURE__ */ jsx("p", {
										className: "forgot-error",
										id: "reset-error",
										role: "alert",
										children: error
									}),
									/* @__PURE__ */ jsx("button", {
										className: "forgot-submit",
										type: "submit",
										children: "Send Reset Link"
									}),
									status && /* @__PURE__ */ jsx("p", {
										className: "forgot-status",
										role: "status",
										children: status
									})
								]
							}),
							/* @__PURE__ */ jsxs("p", {
								className: "forgot-login",
								children: ["Remember your password?", /* @__PURE__ */ jsx("a", {
									href: appPath$1("login"),
									children: "Log in"
								})]
							})
						]
					})]
				})
			})
		]
	});
}
//#endregion
//#region src/App.jsx
var basePath = "/".replace(/\/$/, "");
var appPath = (path) => `${basePath}/${path}`;
var groupsPath = appPath("study-groups");
var createPath = appPath("study-groups/create");
var startTimes = Array.from({ length: 96 }, (_, index) => {
	const hour = Math.floor(index / 4);
	const minutes = String(index % 4 * 15).padStart(2, "0");
	return {
		value: `${String(hour).padStart(2, "0")}:${minutes}`,
		label: `${hour % 12 || 12}:${minutes} ${hour < 12 ? "AM" : "PM"}`
	};
});
function ArrowLeft() {
	return /* @__PURE__ */ jsx("svg", {
		viewBox: "0 0 16 16",
		fill: "none",
		"aria-hidden": "true",
		children: /* @__PURE__ */ jsx("path", {
			d: "M12.5 8h-9m4-4-4 4 4 4",
			stroke: "currentColor",
			strokeWidth: "1.3",
			strokeLinecap: "round",
			strokeLinejoin: "round"
		})
	});
}
function Header() {
	return /* @__PURE__ */ jsx("header", {
		className: "site-header",
		children: /* @__PURE__ */ jsxs("div", {
			className: "header-inner",
			children: [/* @__PURE__ */ jsx("a", {
				className: "brand",
				href: groupsPath,
				"aria-label": "Learnify home",
				children: /* @__PURE__ */ jsx("img", {
					src: appPath("learnify-logo.svg"),
					alt: "Learnify",
					width: "200",
					height: "56"
				})
			}), /* @__PURE__ */ jsxs("nav", {
				className: "header-nav",
				"aria-label": "Main navigation",
				children: [
					/* @__PURE__ */ jsx("a", {
						href: appPath("about"),
						children: "About"
					}),
					/* @__PURE__ */ jsx("a", {
						href: appPath("contact"),
						children: "Contact"
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "account-links",
						children: [
							/* @__PURE__ */ jsx("a", {
								href: appPath("login"),
								children: "Login"
							}),
							/* @__PURE__ */ jsx("span", {
								"aria-hidden": "true",
								children: "/"
							}),
							/* @__PURE__ */ jsx("a", {
								href: appPath("register"),
								children: "Create Account"
							})
						]
					})
				]
			})]
		})
	});
}
function Field({ name, label, error, className = "", children }) {
	return /* @__PURE__ */ jsxs("div", {
		className: `form-field ${className}`,
		children: [
			/* @__PURE__ */ jsx("label", {
				htmlFor: name,
				children: label
			}),
			children,
			error && /* @__PURE__ */ jsx("p", {
				className: "field-error",
				id: `${name}-error`,
				role: "alert",
				children: error
			})
		]
	});
}
function CreateGroup({ navigate, onCreated }) {
	const [form, setForm] = useState({ ...EMPTY_GROUP });
	const [errors, setErrors] = useState({});
	const [requestError, setRequestError] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const submissionInProgress = useRef(false);
	const formRef = useRef(null);
	function changeField(event) {
		const { name, value } = event.target;
		setForm((current) => ({
			...current,
			[name]: value
		}));
		setErrors((current) => ({
			...current,
			[name]: void 0
		}));
		setRequestError("");
	}
	function fieldProps(name) {
		return {
			id: name,
			name,
			value: form[name],
			onChange: changeField,
			"aria-invalid": Boolean(errors[name]),
			"aria-describedby": errors[name] ? `${name}-error` : void 0
		};
	}
	async function submit(event) {
		event.preventDefault();
		if (submissionInProgress.current) return;
		const validationErrors = validateGroup(form);
		setErrors(validationErrors);
		setRequestError("");
		const firstInvalidField = Object.keys(validationErrors)[0];
		if (firstInvalidField) {
			formRef.current.elements.namedItem(firstInvalidField)?.focus();
			return;
		}
		submissionInProgress.current = true;
		setSubmitting(true);
		try {
			onCreated(await createStudyGroup(form));
			navigate(groupsPath);
		} catch (error) {
			setRequestError(error.message);
		} finally {
			submissionInProgress.current = false;
			setSubmitting(false);
		}
	}
	return /* @__PURE__ */ jsxs("div", {
		className: "content create-content",
		children: [
			/* @__PURE__ */ jsxs("a", {
				className: "button button-outline back-link",
				href: groupsPath,
				onClick: (event) => {
					event.preventDefault();
					navigate(groupsPath);
				},
				children: [/* @__PURE__ */ jsx(ArrowLeft, {}), " All groups"]
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "page-heading",
				children: [/* @__PURE__ */ jsx("h1", { children: "Create a Study Group" }), /* @__PURE__ */ jsx("p", { children: "Set up a space for classmates to meet, collaborate, and ask questions." })]
			}),
			/* @__PURE__ */ jsxs("form", {
				className: "group-form",
				onSubmit: submit,
				noValidate: true,
				ref: formRef,
				"aria-busy": submitting,
				children: [
					/* @__PURE__ */ jsxs("fieldset", {
						disabled: submitting,
						children: [/* @__PURE__ */ jsx("legend", {
							className: "sr-only",
							children: "Study group details"
						}), /* @__PURE__ */ jsxs("div", {
							className: "form-grid",
							children: [
								/* @__PURE__ */ jsx(Field, {
									name: "group_name",
									label: "Group name",
									error: errors.group_name,
									className: "half-field",
									children: /* @__PURE__ */ jsx("input", {
										...fieldProps("group_name"),
										placeholder: "e.g., CSE 312 Exam Prep",
										maxLength: 120,
										required: true,
										autoComplete: "off"
									})
								}),
								/* @__PURE__ */ jsx(Field, {
									name: "course_code",
									label: "Course",
									error: errors.course_code,
									className: "half-field",
									children: /* @__PURE__ */ jsx("div", {
										className: "select-wrap",
										children: /* @__PURE__ */ jsxs("select", {
											...fieldProps("course_code"),
											className: form.course_code ? "" : "placeholder-value",
											required: true,
											children: [/* @__PURE__ */ jsx("option", {
												value: "",
												disabled: true,
												children: "Select a course"
											}), COURSES.map((course) => /* @__PURE__ */ jsxs("option", {
												value: course.code,
												children: [
													course.code,
													" — ",
													course.name
												]
											}, course.code))]
										})
									})
								}),
								/* @__PURE__ */ jsx(Field, {
									name: "description",
									label: "Description",
									className: "full-field",
									children: /* @__PURE__ */ jsx("textarea", {
										...fieldProps("description"),
										placeholder: "What will your group study or work on?",
										maxLength: 2e3,
										rows: 3
									})
								}),
								/* @__PURE__ */ jsx(Field, {
									name: "meeting_date",
									label: "Meeting date",
									error: errors.meeting_date,
									className: "third-field",
									children: /* @__PURE__ */ jsx("input", {
										...fieldProps("meeting_date"),
										type: "date",
										className: form.meeting_date ? "" : "placeholder-value",
										onClick: (event) => event.currentTarget.showPicker?.()
									})
								}),
								/* @__PURE__ */ jsx(Field, {
									name: "start_time",
									label: "Start time",
									error: errors.start_time,
									className: "third-field",
									children: /* @__PURE__ */ jsx("div", {
										className: "select-wrap",
										children: /* @__PURE__ */ jsxs("select", {
											...fieldProps("start_time"),
											className: form.start_time ? "" : "placeholder-value",
											children: [/* @__PURE__ */ jsx("option", {
												value: "",
												children: "Select a time"
											}), startTimes.map((time) => /* @__PURE__ */ jsx("option", {
												value: time.value,
												children: time.label
											}, time.value))]
										})
									})
								}),
								/* @__PURE__ */ jsx(Field, {
									name: "location",
									label: "Location or link",
									className: "third-field",
									children: /* @__PURE__ */ jsx("input", {
										...fieldProps("location"),
										placeholder: "Library room or meeting URL",
										maxLength: 500
									})
								}),
								/* @__PURE__ */ jsx(Field, {
									name: "group_size",
									label: "Maximum members",
									error: errors.group_size,
									className: "third-field",
									children: /* @__PURE__ */ jsx("input", {
										...fieldProps("group_size"),
										type: "number",
										min: "2",
										max: "100",
										step: "1",
										required: true
									})
								}),
								/* @__PURE__ */ jsx(Field, {
									name: "visibility",
									label: "Group visibility",
									className: "two-thirds-field",
									children: /* @__PURE__ */ jsx("div", {
										className: "select-wrap",
										children: /* @__PURE__ */ jsxs("select", {
											...fieldProps("visibility"),
											children: [/* @__PURE__ */ jsx("option", {
												value: "public",
												children: "Public — anyone can request to join"
											}), /* @__PURE__ */ jsx("option", {
												value: "private",
												children: "Private — only invited members can view"
											})]
										})
									})
								})
							]
						})]
					}),
					/* @__PURE__ */ jsx("p", {
						className: "form-note",
						children: "Members can post questions, share resources, and coordinate future sessions."
					}),
					requestError && /* @__PURE__ */ jsx("p", {
						className: "request-error",
						role: "alert",
						children: requestError
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "form-actions",
						children: [/* @__PURE__ */ jsx("button", {
							className: "button button-outline",
							type: "button",
							disabled: submitting,
							onClick: () => navigate(groupsPath),
							children: "Cancel"
						}), /* @__PURE__ */ jsxs("button", {
							className: "button button-primary",
							type: "submit",
							disabled: submitting,
							children: [submitting && /* @__PURE__ */ jsx("span", {
								className: "button-spinner",
								"aria-hidden": "true"
							}), submitting ? "Creating…" : "Create group"]
						})]
					})
				]
			})
		]
	});
}
function GroupList({ navigate, createdGroup, clearCreated }) {
	const [groups, setGroups] = useState(createdGroup ? [createdGroup] : []);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [loadAttempt, setLoadAttempt] = useState(0);
	useEffect(() => {
		const controller = new AbortController();
		getStudyGroups(controller.signal).then((loadedGroups) => {
			if (controller.signal.aborted) return;
			const newlyCreated = createdGroup && !loadedGroups.some((group) => group.group_id === createdGroup.group_id);
			setGroups(newlyCreated ? [createdGroup, ...loadedGroups] : loadedGroups);
			setError("");
		}).catch((requestError) => {
			if (!controller.signal.aborted) setError(requestError.message);
		}).finally(() => {
			if (!controller.signal.aborted) setLoading(false);
		});
		return () => controller.abort();
	}, [createdGroup, loadAttempt]);
	function retry() {
		setLoading(true);
		setError("");
		setLoadAttempt((current) => current + 1);
	}
	return /* @__PURE__ */ jsxs("div", {
		className: "content list-content",
		children: [
			/* @__PURE__ */ jsxs("div", {
				className: "list-heading",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "page-heading",
					children: [/* @__PURE__ */ jsx("h1", { children: "Study Groups" }), /* @__PURE__ */ jsx("p", { children: "Find your people. Learn together." })]
				}), /* @__PURE__ */ jsxs("a", {
					className: "button button-primary",
					href: createPath,
					onClick: (event) => {
						event.preventDefault();
						clearCreated();
						navigate(createPath);
					},
					children: [/* @__PURE__ */ jsx("span", {
						className: "plus-icon",
						"aria-hidden": "true",
						children: "+"
					}), " Create a study group"]
				})]
			}),
			createdGroup && /* @__PURE__ */ jsx("p", {
				className: "success-message",
				role: "status",
				children: "Your study group has been created."
			}),
			error && /* @__PURE__ */ jsxs("div", {
				className: "list-error",
				role: "alert",
				children: [/* @__PURE__ */ jsx("p", { children: error }), /* @__PURE__ */ jsx("button", {
					className: "button button-outline",
					onClick: retry,
					children: "Try again"
				})]
			}),
			loading && !groups.length && /* @__PURE__ */ jsx("p", {
				className: "list-status",
				role: "status",
				children: "Loading study groups…"
			}),
			!loading && !error && !groups.length && /* @__PURE__ */ jsxs("div", {
				className: "empty-state",
				children: [
					/* @__PURE__ */ jsx("svg", {
						viewBox: "0 0 48 48",
						fill: "none",
						"aria-hidden": "true",
						children: /* @__PURE__ */ jsx("path", {
							d: "M8 11a3 3 0 0 1 3-3h10a5 5 0 0 1 3 1 5 5 0 0 1 3-1h10a3 3 0 0 1 3 3v25H27a5 5 0 0 0-3 1 5 5 0 0 0-3-1H8V11Zm16-2v28M13 16h6m-6 6h6m10-6h6m-6 6h6",
							stroke: "currentColor",
							strokeWidth: "2",
							strokeLinecap: "round",
							strokeLinejoin: "round"
						})
					}),
					/* @__PURE__ */ jsx("h2", { children: "Good things start with a group." }),
					/* @__PURE__ */ jsx("p", { children: "Create the first study group and bring your classmates together." }),
					/* @__PURE__ */ jsx("button", {
						className: "button button-primary",
						onClick: () => navigate(createPath),
						children: "Create a study group"
					})
				]
			}),
			/* @__PURE__ */ jsx("div", {
				className: "group-list",
				"aria-label": "Study groups",
				children: groups.map((group) => /* @__PURE__ */ jsxs("article", {
					className: "study-group-card",
					children: [
						/* @__PURE__ */ jsxs("div", {
							className: "group-card-top",
							children: [/* @__PURE__ */ jsx("span", {
								className: "course-badge",
								children: group.course_code
							}), /* @__PURE__ */ jsx("span", {
								className: "group-visibility",
								children: group.visibility === "private" ? "Private group" : "Public group"
							})]
						}),
						/* @__PURE__ */ jsx("h2", { children: group.group_name }),
						group.description && /* @__PURE__ */ jsx("p", {
							className: "group-description",
							children: group.description
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "group-card-meta",
							children: [
								/* @__PURE__ */ jsxs("span", { children: [
									group.member_count ?? 1,
									" of ",
									group.group_size,
									" members"
								] }),
								group.meeting_date && /* @__PURE__ */ jsx("span", { children: (/* @__PURE__ */ new Date(`${group.meeting_date}T12:00:00`)).toLocaleDateString("en-US", {
									month: "short",
									day: "numeric"
								}) }),
								group.location && /* @__PURE__ */ jsx("span", { children: group.location })
							]
						})
					]
				}, group.group_id))
			})
		]
	});
}
function App() {
	const [path, setPath] = useState(window.location.pathname.replace(/\/$/, ""));
	const [createdGroup, setCreatedGroup] = useState(null);
	const isGroupList = path === groupsPath;
	const isCreatePage = path === createPath;
	const isForgotPassword = path === appPath("forgot-password") || path === basePath || path === "";
	useEffect(() => {
		const updatePath = () => setPath(window.location.pathname.replace(/\/$/, ""));
		window.addEventListener("popstate", updatePath);
		return () => window.removeEventListener("popstate", updatePath);
	}, []);
	useEffect(() => {
		document.title = `${isForgotPassword ? "Forgot Password" : isGroupList ? "Study Groups" : isCreatePage ? "Create a Study Group" : "Page not found"} | Learnify`;
	}, [
		isGroupList,
		isCreatePage,
		isForgotPassword
	]);
	function navigate(nextPath) {
		window.history.pushState({}, "", nextPath);
		setPath(nextPath);
		window.scrollTo({
			top: 0,
			behavior: "instant"
		});
	}
	if (isForgotPassword) return /* @__PURE__ */ jsx(ForgotPassword, {});
	return /* @__PURE__ */ jsxs(Fragment, { children: [
		/* @__PURE__ */ jsx("a", {
			className: "skip-link",
			href: "#main-content",
			children: "Skip to content"
		}),
		/* @__PURE__ */ jsx(Header, {}),
		/* @__PURE__ */ jsx("main", {
			className: "main-surface",
			id: "main-content",
			children: isGroupList ? /* @__PURE__ */ jsx(GroupList, {
				navigate,
				createdGroup,
				clearCreated: () => setCreatedGroup(null)
			}) : isCreatePage ? /* @__PURE__ */ jsx(CreateGroup, {
				navigate,
				onCreated: setCreatedGroup
			}) : /* @__PURE__ */ jsxs("div", {
				className: "content list-content",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "page-heading",
					children: [/* @__PURE__ */ jsx("h1", { children: "Page not found" }), /* @__PURE__ */ jsx("p", { children: "We couldn’t find the page you’re looking for." })]
				}), /* @__PURE__ */ jsx("a", {
					className: "button button-outline",
					href: groupsPath,
					children: "Back to study groups"
				})]
			})
		})
	] });
}
//#endregion
export { App as default };
