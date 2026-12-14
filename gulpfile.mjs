import path from 'node:path';
import gulp from 'gulp';
import browserSyncLib from 'browser-sync';
import * as dartSass from 'sass';
import gulpSass from 'gulp-sass';
import autoprefixer from 'gulp-autoprefixer';
import cssmin from 'gulp-clean-css';
import concat from 'gulp-concat';
import uglify from 'gulp-uglify';
import postcss from 'gulp-postcss';
import reporter from 'postcss-reporter';
import syntaxScss from 'postcss-scss';
import stylelint from 'stylelint';
import stylistic from '@stylistic/stylelint-plugin';
import newer from 'gulp-changed';
import { deleteAsync } from 'del';
import merge from 'ordered-read-streams';

const sass = gulpSass(dartSass);
const browserSync = browserSyncLib.create();

// Dart Sass: also resolve imports like "./node_modules/susy/..." from the project root
const sassOptions = { loadPaths: ['scss', process.cwd()] };

// Formatting rules moved out of stylelint core into @stylistic/stylelint-plugin
const STYLE = '@stylistic/';
const stylelintConfig = {
    plugins: [stylistic],
    rules: {
        'block-no-empty': true,
        'color-no-invalid-hex': true,
        'function-url-quotes': 'always',
        'media-feature-name-no-vendor-prefix': true,
        'property-no-vendor-prefix': true,
        'value-no-vendor-prefix': true,
        [STYLE + 'declaration-colon-space-after']: 'always',
        [STYLE + 'declaration-colon-space-before']: 'never',
        [STYLE + 'function-comma-space-after']: 'always',
        [STYLE + 'media-feature-colon-space-after']: 'always',
        [STYLE + 'media-feature-colon-space-before']: 'never',
        [STYLE + 'max-empty-lines']: 5,
        [STYLE + 'number-no-trailing-zeros']: true,
        // replaces the removed "block-no-single-line" rule
        [STYLE + 'block-opening-brace-newline-after']: 'always',
        [STYLE + 'block-closing-brace-newline-before']: 'always',
        [STYLE + 'declaration-block-trailing-semicolon']: 'always',
        [STYLE + 'selector-list-comma-space-before']: 'never',
        [STYLE + 'string-quotes']: 'double',
    }
};

/**
 * When a file is deleted from the source folder, delete its copy in the output folder
 */
function mirrorDeletes(watcher, from, to) {
    watcher.on('unlink', function (filepath) {
        const relative = path.relative(path.normalize(from), path.normalize(filepath));
        return deleteAsync(path.join(to, relative));
    });
}

const browsers = { overrideBrowserslist: ['last 15 versions', '> 1%', 'ie 8', 'ie 7'], cascade: true };
const OUT = 'MODULE_2017_PRESENTATION/MODULE_2017_MAIN/';

/**
 * Lint scss
 */
gulp.task('scss-lint', function () {
    const processors = [
        stylelint({ config: stylelintConfig }),
        reporter({ clearReportedMessages: true, throwError: true })
    ];

    return gulp.src([
        'app/assets/sass/*.scss', 'app/assets/sass/**/*.scss',
        // Ignore linting vendor assets
        '!app/assets/sass/_settings.scss', '!app/assets/sass/_base.scss', '!app/assets/sass/lib/*.scss'
    ], { allowEmpty: true })
        .pipe(postcss(processors, { syntax: syntaxScss }));
});

/**
 * Compile files from scss
 */
gulp.task('sass', function () {
    const scssStream = gulp.src(['app/assets/sass/styles.scss'], { allowEmpty: true, sourcemaps: true })
        .pipe(sass(sassOptions).on('error', function (err) {
            browserSync.notify(err.message);
            sass.logError.call(this, err);
        }))
        .pipe(autoprefixer(browsers))
        .pipe(gulp.dest('app/assets/shared/css/'));

    const cssStream = gulp.src(['app/assets/shared/css/bootstrap.min.css'], { sourcemaps: true });

    return merge([scssStream, cssStream])
        .pipe(concat('presentation.css'))
        .pipe(gulp.dest('app/assets/shared/css/', { sourcemaps: '.' }));
});

gulp.task('css-concat', gulp.series('sass', function cssConcat() {
    return gulp.src(['app/assets/css/bootstrap.min.css', 'app/assets/css/styles.css'], { allowEmpty: true })
        .pipe(concat('presentation.css'))
        .pipe(gulp.dest('app/assets/css/'));
}));

gulp.task('sass-prod', function () {
    return gulp.src(['app/assets/sass/styles.scss'], { allowEmpty: true, sourcemaps: true })
        .pipe(sass(sassOptions).on('error', sass.logError))
        .pipe(autoprefixer(browsers))
        .pipe(cssmin({ compatibility: 'ie8' }))
        .pipe(gulp.dest(OUT + 'shared/css/', { sourcemaps: true }));
});

/**
 * Minify custom js scripts
 */
gulp.task('scripts', function () {
    return gulp.src(['app/assets/shared/js/lib/bootstrap.min.js', 'app/assets/shared/js/lib/TweenMax.min.js', 'app/assets/shared/js/lib/hammer.min.js', 'app/assets/shared/js/lib/jquery.hammer.js', 'app/assets/shared/js/init.js'])
        .pipe(concat('presentation.js'))
        .pipe(gulp.dest('app/assets/shared/js/'));
});

gulp.task('scripts-prod', function () {
    return gulp.src('app/assets/js/app.min.js', { allowEmpty: true })
        .pipe(uglify())
        .pipe(gulp.dest(OUT + 'shared/js/app.min.js'));
});

/**
 * Reload page when views change
 */
gulp.task('views', function (done) {
    browserSync.reload();
    console.log('Refresh');
    done();
});

/**
 * Copies templates and assets from external modules and dirs
 */
gulp.task('copy-files', function () {
    return gulp.src(['app/assets/**/*', '!app/assets/{sass,sass/**}'], { encoding: false })
        .pipe(gulp.dest(OUT));
});

gulp.task('sync', function () {
    return gulp.src(['app/assets/**/*', '!app/assets/{sass,sass/**}', '!app/assets/shared/js/{init.js}', '!app/assets/shared/js/{init.js,lib/**}'], { encoding: false })
        .pipe(newer(OUT))
        .pipe(gulp.dest(OUT))
        .pipe(browserSync.stream());
});

/**
 * Launch the Server
 */
gulp.task('browser-sync', gulp.series('sync', function serve(done) {
    browserSync.init({
        // Change as required
        port: 8080,
        proxy: '192.165.1.103/projects/dbr-resistance/MODULE_2017_PRESENTATION/MODULE_2017_MAIN/',
        socket: {
            // For local development only use the default BrowserSync local URL.
            // domain: 'localhost:3000',
            // For external development (e.g on a mobile or tablet) use an external URL.
            // You will need to update this to whatever BS tells you is the external URL when you run Gulp.
            domain: '192.165.1.103:8080'
        }
    });
    done();
}));

/**
 * Watch scss files for changes & recompile
 * Watch views folder for changes and reload BrowserSync
 */
gulp.task('watch', function () {
    gulp.watch(['app/assets/sass/*.scss', 'app/sass/**/*.scss'], gulp.parallel('scss-lint', 'sass'));
    gulp.watch(['app/assets/shared/js/**/*'], gulp.series('scripts'));
    gulp.watch(['app/assets/images/*', 'app/assets/images/**/*'], gulp.series('sync'));

    const watcher = gulp.watch(['app/assets/**/*', 'app/assets/**/js/*', '!app/assets/{sass,sass/**}', '!app/assets/shared/css/presentation.css', '!app/assets/shared/css/presentation.css.map', '!app/assets/shared/js/init.js'], gulp.series('sync'));
    mirrorDeletes(watcher, 'app/assets', OUT);
});

/**
 * Default task, running just `gulp` will compile the sass,
 * compile the scripts, launch BrowserSync & watch files.
 */
gulp.task('default', gulp.parallel('browser-sync', 'watch'));
gulp.task('firstcopy', gulp.series('copy-files'));
gulp.task('build', gulp.parallel('sass-prod', 'scripts-prod'));
