const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const projectController = require('../controllers/project-controller');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const leadsLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Terlalu banyak pengiriman pesan. Silakan coba lagi sebentar.' }
});

// Route for updating project profile
router.put('/:id/profile', authenticateToken, projectController.updateProjectProfile);

// Route for updating project custom HTML from Visual Editor (Restricted to Admin only to prevent Stored XSS)
router.put('/:id/html', authenticateToken, requireAdmin, projectController.updateProjectHtml);

// Route for updating project overrides (Delta Overrides Compiler architecture)
router.put('/:id/overrides', authenticateToken, projectController.updateProjectOverrides);

// Route for getting project revision history
router.get('/:id/revisions', authenticateToken, projectController.getProjectRevisions);

// Route for rolling back a project to a specific revision
router.post('/:id/revisions/:revisionId/rollback', authenticateToken, projectController.rollbackProjectRevision);

// Public route for B2B / Export inquiry leads from tenant websites
router.post('/:id/leads', leadsLimiter, projectController.submitProjectLead);

// Public route to get all active directory listings
router.get('/directory', projectController.getDirectory);

module.exports = router;
