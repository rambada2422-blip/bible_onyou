#include <math.h>
#include <stdint.h>

/* Interpolate the control grid, then bilinearly sample the painted RGB frame. */
void remap(const uint8_t *source, uint8_t *output,
           const float *grid_x, const float *grid_y,
           int width, int height, int columns, int rows) {
    for (int y = 0; y < height; y++) {
        float grid_row = (float)y * (rows - 1) / (height - 1);
        int row = fminf(rows - 2, (int)grid_row);
        float v = grid_row - row;

        for (int x = 0; x < width; x++) {
            float grid_column = (float)x * (columns - 1) / (width - 1);
            int column = fminf(columns - 2, (int)grid_column);
            float u = grid_column - column;
            int k = row * columns + column;
            float a = (1-u)*(1-v), b = u*(1-v), c = (1-u)*v, d = u*v;
            float sx = a*grid_x[k] + b*grid_x[k+1] + c*grid_x[k+columns] + d*grid_x[k+columns+1];
            float sy = a*grid_y[k] + b*grid_y[k+1] + c*grid_y[k+columns] + d*grid_y[k+columns+1];

            sx = fminf(width - 1.001f, fmaxf(0, sx));
            sy = fminf(height - 1.001f, fmaxf(0, sy));
            int ix = (int)sx, iy = (int)sy;
            float px = sx - ix, py = sy - iy;
            for (int channel = 0; channel < 3; channel++) {
                const uint8_t *p = source + (iy * width + ix) * 3 + channel;
                float top = (1-px)*p[0] + px*p[3];
                float bottom = (1-px)*p[width*3] + px*p[width*3+3];
                output[(y * width + x) * 3 + channel] = (1-py)*top + py*bottom;
            }
        }
    }
}
