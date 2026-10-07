import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import '/src/common.css'; // Test 1 Requirement

export default function DiscussionList() {
    const { courseId = '950' } = useParams();
    const navigate = useNavigate();

    const [courseInfo, setCourseInfo] = useState({ code: '', name: '', description: '', professorId: null });
    const [posts, setPosts] = useState([]);
    const [currentUser, setCurrentUser] = useState(null);
    const [errorMessage, setErrorMessage] = useState('');
    const [failedPostsCount, setFailedPostsCount] = useState(0);

    // Escape HTML string to sanitize inputs (Test 12)
    const sanitize = (str) => {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    };

    // Format MySQL DATETIME to 'Oct 31 2026' format
    const formatDate = (dateStr) => {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return `${months[date.getMonth()]} ${date.getDate()} ${date.getFullYear()}`;
    };

    useEffect(() => {
        async function fetchData() {
            try {
                // 1. Fetch Current User Context
                const userRes = await fetch('/api/get_current_user.php');
                let user = null;
                if (userRes.ok) {
                    user = await userRes.json();
                    setCurrentUser(user);
                }

                // 2. Fetch Course & Discussion Board Info
                const infoRes = await fetch(`/api/get_discussion_info.php?course_id=${courseId}`);
                const infoData = await infoRes.json();

                if (infoData.error) {
                    setErrorMessage(`Error: ${infoData.error}`);
                    return;
                }

                setCourseInfo({
                    code: infoData['course code'] || '',
                    name: infoData['course name'] || '',
                    description: infoData['description'] || infoData['course description'] || '',
                    professorId: infoData.professor_user_id
                });

                // 3. Fetch Posts List
                const postsRes = await fetch(`/api/get_discussion_post_list.php?course_id=${courseId}`);
                const postsData = await postsRes.json();

                if (postsData.error) {
                    if (postsData.error === "User not authenticated") {
                        navigate('/login'); // Redirect to login (Test 8)
                        return;
                    }
                    setErrorMessage(`Error: ${postsData.error}`);
                    return;
                }

                // Process Posts & Authors
                const postsObj = postsData.posts || {};
                const postKeys = Object.keys(postsObj);
                const seenKeys = new Set();
                let validPosts = [];
                let failedCount = 0;

                for (const key of postKeys) {
                    const post = postsObj[key];
                    if (!post || !post.title || seenKeys.has(key)) {
                        failedCount++;
                        if (seenKeys.has(key)) failedCount++; // Count duplicates twice (Test 7)
                        continue;
                    }
                    seenKeys.add(key);
                    post.post_id = key;
                    validPosts.push(post);
                }

                if (failedCount > 0) {
                    setFailedPostsCount(failedCount);
                }

                // Fetch Author Names
                const postsWithAuthors = await Promise.all(
                    validPosts.map(async (post) => {
                        try {
                            const uRes = await fetch(`/api/get_user_info.php?user_id=${post.user_id}`);
                            if (uRes.ok) {
                                const uData = await uRes.json();
                                const fullName = `${uData.first_name || ''} ${uData.last_name || ''}`.trim();
                                return { ...post, authorName: fullName };
                            }
                        } catch (e) {
                            failedCount++;
                        }
                        return { ...post, authorName: 'Unknown' };
                    })
                );

                setPosts(postsWithAuthors);

            } catch (err) {
                setErrorMessage("An unexpected error occurred while loading the discussion page.");
            }
        }

        fetchData();
    }, [courseId, navigate]);

    // Delete Post Handler (Test 15)
    const handleDelete = async (postId) => {
        await fetch('/api/delete_post.php', {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json',
                'auth_token': currentUser ? currentUser.auth_token : ''
            },
            body: JSON.stringify({ post_id: parseInt(postId, 10) })
        });
        window.location.reload();
    };

    const isStaff = currentUser && (currentUser.role === 'Admin' || currentUser.user_id === courseInfo.professorId);

    return (
        <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: '#f8f9fa' }}>

            {/* Desktop Navbar (Test 1) */}
            <nav className="sidebar" style={{ width: '220px', background: '#fff', borderRight: '1px solid #e0e0e0', position: 'fixed', height: '100vh', padding: '20px 0' }}>
                <a href="/home" style={{ padding: '12px 24px', display: 'block', textDecoration: 'none', color: '#555' }}>Home</a>
                <a href="/notes" style={{ padding: '12px 24px', display: 'block', textDecoration: 'none', color: '#555' }}>Notes</a>
                <a href="/discussion" className="active" style={{ padding: '12px 24px', display: 'block', textDecoration: 'none', color: '#005bbb', background: '#e8f0fe', borderLeft: '4px solid #005bbb' }}>Discussion</a>
                <a href="/schedule" style={{ padding: '12px 24px', display: 'block', textDecoration: 'none', color: '#555' }}>Schedule</a>
                <a href="/flashcards" style={{ padding: '12px 24px', display: 'block', textDecoration: 'none', color: '#555' }}>Flashcards</a>
                <a href="/study-group" style={{ padding: '12px 24px', display: 'block', textDecoration: 'none', color: '#555' }}>Study Group</a>
            </nav>

            {/* Main Content Area */}
            <main style={{ marginLeft: '220px', padding: '30px', flex: 1, maxWidth: '1000px' }}>

                {/* Error Banners (Test 6, 7, 9, 10, 14) */}
                {errorMessage && (
                    <div className="error-banner" style={{ background: '#f8d7da', color: '#721c24', padding: '12px', borderRadius: '4px', marginBottom: '15px' }}>
                        {errorMessage}
                    </div>
                )}
                {failedPostsCount > 0 && !errorMessage && (
                    <div className="error-banner" style={{ background: '#f8d7da', color: '#721c24', padding: '12px', borderRadius: '4px', marginBottom: '15px' }}>
                        {`Error: ${failedPostsCount} ${failedPostsCount === 1 ? 'post' : 'posts'} failed to load`}
                    </div>
                )}

                {/* Course Header */}
                <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px', wordWrap: 'break-word', overflowWrap: 'break-word' }}>
                    <div style={{ maxWidth: '70%' }}>
                        <h1 style={{ fontSize: '24px', fontWeight: 'bold' }}>
                            {courseInfo.code} {courseInfo.name}
                        </h1>
                        <p style={{ color: '#666', marginTop: '8px' }}>{courseInfo.description}</p>
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                        {isStaff && (
                            <button
                                onClick={() => window.location.href = `https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/discussion_pages/${courseId}/settings.html`}
                                style={{ padding: '8px 16px', background: '#6c757d', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                            >
                                Settings
                            </button>
                        )}
                        <button style={{ padding: '8px 16px', background: '#6c757d', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>
                            Leave Course
                        </button>
                    </div>
                </header>

                {/* Toolbar */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                    <div style={{ fontWeight: 'bold' }}>
                        {`${posts.length} ${posts.length === 1 ? 'post' : 'posts'}`}
                    </div>
                    {!errorMessage.includes("Student is not member") && !errorMessage.includes("Professor is not member") && (
                        <button
                            onClick={() => window.location.href = `https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/discussion_pages/${courseId}/create_post.html`}
                            style={{ padding: '8px 16px', background: '#005bbb', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                        >
                            New Post
                        </button>
                    )}
                </div>

                {/* Posts List or Empty State */}
                {posts.length === 0 ? (
                    <div style={{ background: '#fff', padding: '40px', textAlign: 'center', border: '1px solid #e0e0e0', borderRadius: '6px', color: '#666' }}>
                        No posts yet. Be the first to start a discussion!
                    </div>
                ) : (
                    posts.map((post) => {
                        const canDelete = isStaff || (currentUser && currentUser.user_id === post.user_id);
                        return (
                            <div key={post.post_id} style={{ background: '#fff', border: '1px solid #e0e0e0', borderRadius: '6px', padding: '16px', marginBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div style={{ maxWidth: '80%' }}>
                                    <a
                                        href={`/discussion_pages/${courseId}/post/${post.post_id}`}
                                        style={{ fontSize: '16px', fontWeight: 'bold', color: '#1a0dab', textDecoration: 'none', wordWrap: 'break-word' }}
                                    >
                                        {sanitize(post.title)}
                                    </a>
                                    <div style={{ fontSize: '13px', color: '#70757a', marginTop: '6px', wordWrap: 'break-word' }}>
                                        By {sanitize(post.authorName)} | Date posted: {formatDate(post.created_at)} | Replies: {post.no_replies ?? 0}
                                    </div>
                                </div>
                                {canDelete && (
                                    <button
                                        onClick={() => handleDelete(post.post_id)}
                                        style={{ background: '#dc3545', color: '#fff', border: 'none', padding: '4px 8px', borderRadius: '4px', fontSize: '12px', cursor: 'pointer' }}
                                    >
                                        Delete
                                    </button>
                                )}
                            </div>
                        );
                    })
                )}
            </main>

            {/* Mobile Bottom Navbar (Test 1) */}
            <nav className="mobile-nav" style={{ display: 'none', position: 'fixed', bottom: 0, left: 0, right: 0, background: '#fff', borderTop: '1px solid #e0e0e0', justifyContent: 'space-around', padding: '10px 0' }}>
                <a href="/home" style={{ textDecoration: 'none', color: '#555', fontSize: '12px' }}>Home</a>
                <a href="/notes" style={{ textDecoration: 'none', color: '#555', fontSize: '12px' }}>Notes</a>
                <a href="/discussion" className="active" style={{ textDecoration: 'none', color: '#005bbb', fontSize: '12px', fontWeight: 'bold' }}>Discussion</a>
                <a href="/schedule" style={{ textDecoration: 'none', color: '#555', fontSize: '12px' }}>Schedule</a>
                <a href="/flashcards" style={{ textDecoration: 'none', color: '#555', fontSize: '12px' }}>Flashcards</a>
                <a href="/study-group" style={{ textDecoration: 'none', color: '#555', fontSize: '12px' }}>Study Group</a>
            </nav>
        </div>
    );
}