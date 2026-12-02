import { HashRouter, Route, Routes } from 'react-router-dom'
import Signup from './Signup'
import Login from './Login'
import Home from './pages/home/Home'
import LandingPage from './pages/landing-page/LandingPage'
import StudyGroups from './pages/StudyGroups'
import StudyGroupList from './pages/StudyGroupList'
import StudyGroup from './pages/study-group/StudyGroup'
import JoinStudyGroup from './pages/study-group/JoinStudyGroup'
import StudyGroupPost from './pages/study-group-posts/StudyGroupPost'
import EditStudyGroupPost from './pages/study-group-posts/EditStudyGroupPost'
import CreateStudyGroupPost from './pages/study-group-posts/CreateStudyGroupPost'
import ForgotPassword from './pages/password-recovery/ForgotPassword'
import ResetPassword from './pages/password-recovery/ResetPassword'
import TestPage from './test/TestPage'
import TestPage2 from './test/TestPage2'
import { AuthProvider, RequireAuth, RequireGuest } from './AuthContext'
import DiscussionList from './pages/discussion/board/DiscussionList'
import DiscussionPages from './pages/discussion/overview/DiscussionPages'
import PageLayout from './components/layout/PageLayout'
import DiscussionSettings from './pages/discussion/settings/DiscussionSettings'
import AccountSettings from './pages/AccountSettings'
import DiscussionPageCreation from './pages/discussion/creation/DiscussionPageCreation'
import DiscussionPostCreation from './pages/discussion/post-creation/DiscussionPostCreation'
import DiscussionPost from './pages/discussion/post/DiscussionPost'
import CreateQuiz from './pages/quizzes/creation/CreateQuiz'
import EditQuiz from './pages/quizzes/editing/EditQuiz'
import TakeQuiz from './pages/quizzes/taking/TakeQuiz'
import QuizHistory from './pages/quizzes/history/QuizHistory'
import QuizResultDetails from './pages/quizzes/history/QuizResultDetails'
import QuizList from './pages/quizzes/list/QuizList'
import JoinCourse from './pages/join-course/JoinCourse'
import Notes from './pages/notes/Notes'
import CreateNote from './pages/notes/CreateNote'
import ViewNote from './pages/notes/ViewNote'
import EditNote from './pages/notes/EditNote'
import Trash from './pages/notes/Trash'
import FlashcardList from './pages/flashcards/FlashcardList'
import CreateFlashcardSet from './pages/flashcards/CreateFlashcardSet'
import ViewFlashcardSet from './pages/flashcards/ViewFlashcardSet'
import EditFlashcardSet from './pages/flashcards/EditFlashcardSet'
import ComingSoon from './pages/coming-soon/ComingSoon'
import { comingSoonPaths } from './pages/coming-soon/coming-soon-routes'


function App() {
  return (
    // Apply navigations in the same render as auth changes, so a redirect made
    // right after logout (e.g. Settings > Reset Password) is not overridden by
    // RequireAuth sending the user to /login.
    <HashRouter useTransitions={false}>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<RequireGuest><LandingPage /></RequireGuest>} />
          <Route path="/home" element={<RequireAuth><Home /></RequireAuth>} />
          <Route path="/signup" element={<RequireGuest><Signup /></RequireGuest>} />
          <Route path="/login" element={<RequireGuest><Login /></RequireGuest>} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/study-groups" element={<RequireAuth><StudyGroups /></RequireAuth>} />
          <Route path="/study-group-list" element={<RequireAuth><StudyGroupList /></RequireAuth>} />
          <Route path="/study-groups/join" element={<RequireAuth><JoinStudyGroup /></RequireAuth>} />
          <Route path="/study-groups/:groupId" element={<RequireAuth><StudyGroup /></RequireAuth>} />
          <Route path="/study-groups/:groupId/create-post" element={<RequireAuth><CreateStudyGroupPost /></RequireAuth>} />
          <Route path="/study_group_posts/:groupId/:postId/edit" element={<RequireAuth><EditStudyGroupPost /></RequireAuth>} />
          <Route path="/study_group_posts/:groupId/:postId" element={<RequireAuth><StudyGroupPost /></RequireAuth>} />
          <Route path="/settings" element={<RequireAuth><AccountSettings /></RequireAuth>} />
          <Route path="/study-groups/create" element={<RequireAuth><StudyGroups /></RequireAuth>} />
          <Route path="/discussion" element={<RequireAuth><PageLayout><DiscussionPages fullPage /></PageLayout></RequireAuth>} />
          <Route path="/discussion/create" element={<RequireAuth><DiscussionPageCreation /></RequireAuth>} />
          <Route path="/discussion_pages/:courseId" element={<RequireAuth><DiscussionList /></RequireAuth>} />
          <Route path="/discussion_posts/:courseId" element={<RequireAuth><DiscussionList /></RequireAuth>} />
          <Route path="/discussion_pages/:courseId/create_post.html" element={<RequireAuth><DiscussionPostCreation /></RequireAuth>} />
          <Route path="/discussion_posts/:courseId/create_post.html" element={<RequireAuth><DiscussionPostCreation /></RequireAuth>} />
          <Route path="/discussion_pages/:courseId/settings.html" element={<RequireAuth><DiscussionSettings /></RequireAuth>} />
          <Route path="/discussion_posts/:courseId/settings.html" element={<RequireAuth><DiscussionSettings /></RequireAuth>} />
          <Route path="/discussion_posts/:courseId/:postId" element={<RequireAuth><DiscussionPost /></RequireAuth>} />
          <Route path="/discussion_pages/:courseId/:postId" element={<RequireAuth><DiscussionPost /></RequireAuth>} />
          <Route path="/discussion_pages/:courseId/post/:postId" element={<RequireAuth><DiscussionPost /></RequireAuth>} />
          <Route path="/discussion_posts/:courseId/post/:postId" element={<RequireAuth><DiscussionPost /></RequireAuth>} />
          <Route path="/quizzes" element={<RequireAuth><QuizList /></RequireAuth>} />
          <Route path="/create-quiz" element={<RequireAuth><CreateQuiz /></RequireAuth>} />
          <Route path="/edit-quiz/:quizId" element={<RequireAuth><EditQuiz /></RequireAuth>} />
          <Route path="/take-quiz/:quizId" element={<RequireAuth returnAfterLogin><TakeQuiz /></RequireAuth>} />
          <Route path="/quiz-history" element={<RequireAuth><QuizHistory /></RequireAuth>} />
          <Route path="/quiz-history/:quizId" element={<RequireAuth><QuizResultDetails /></RequireAuth>} />
          <Route path="/join-course" element={<JoinCourse />} />
          <Route path="/flashcards" element={<RequireAuth><FlashcardList /></RequireAuth>} />
          <Route path="/flashcards/create" element={<RequireAuth><CreateFlashcardSet /></RequireAuth>} />
          <Route path="/flashcards/:setId" element={<RequireAuth returnAfterLogin><ViewFlashcardSet /></RequireAuth>} />
          <Route path="/flashcards/:setId/edit" element={<RequireAuth><EditFlashcardSet /></RequireAuth>} />
          <Route path="/notes" element={<RequireAuth><Notes /></RequireAuth>} />
          <Route path="/notes/create" element={<RequireAuth><CreateNote /></RequireAuth>} />
          <Route path="/notes/trash" element={<RequireAuth><Trash /></RequireAuth>} />
          <Route path="/view-notes/:id" element={<RequireAuth><ViewNote /></RequireAuth>} />
          <Route path="/edit-notes/:id" element={<RequireAuth><EditNote /></RequireAuth>} />
          {comingSoonPaths.map((path) => (
            <Route key={path} path={path} element={<RequireAuth><ComingSoon /></RequireAuth>} />
          ))}
          
          <Route path="/test" element={<TestPage />} />
          <Route path="/test2" element={<TestPage2 />} />
        </Routes>
      </AuthProvider>
    </HashRouter>
  )
}

export default App
